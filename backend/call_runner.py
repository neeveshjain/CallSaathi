"""
One call, wired end to end: the settings, the connections to OpenAI and
Deepgram, and the loops that move a call's messages between them.

agent.py and testAgent.py both run calls through `run_call`, so a test call
behaves exactly like a phone call. The only difference between them is who
plays the phone: Exotel's WebSocket in agent.py, the microphone and speaker
(or typed text) in testAgent.py. What the agent says and decides lives in
call_logic.py; how it sounds, in speech.py.
"""
import asyncio
import contextlib
import json
import os
from pathlib import Path

from dotenv import load_dotenv
from websockets.asyncio.client import connect

from call_logic import CallSession, SaathiAPI, load_generated_secrets
from speech import GreetingCache, Settings, tls_context

ROOT = Path(__file__).resolve().parent.parent


class Config:
    """Every setting a call needs, read once from the environment."""

    def __init__(self, env=os.environ):
        # One secrets file for the whole project: the .env in the repo root.
        load_dotenv(ROOT / ".env")
        # With no .env, the Go server makes the token this agent shares with it
        # and keeps it beside the database (see internal/config/secrets.go).
        db = Path(env.get("DB_PATH") or "data/saathi.db")
        self.secrets_file = Path(env.get("SECRETS_FILE")
                                 or (db if db.is_absolute() else ROOT / db).parent / "secrets.env")
        load_generated_secrets(self.secrets_file, env)

        self.api_key = env.get("OPENAI_API_KEY", "")
        self.model = env.get("OPENAI_MODEL", "gpt-realtime-2.1")
        self.voice = env.get("OPENAI_VOICE", "marin")
        # Turns the caller's speech into text for the call log. Empty switches it off.
        self.transcribe_model = env.get("OPENAI_TRANSCRIBE_MODEL", "gpt-4o-mini-transcribe")
        # Where each call's audio is written; the Go server serves it from here.
        rec = Path(env.get("RECORDINGS_DIR", "data/recordings"))
        self.recordings_dir = rec if rec.is_absolute() else ROOT / rec
        self.api_url = env.get("SAATHI_API_URL", "http://127.0.0.1:3000")
        self.api_token = env.get("AGENT_API_TOKEN", "")
        self.stream_secret = env.get("STREAM_SECRET", "")
        self.key_required = env.get("STREAM_KEY_REQUIRED", "") == "on" and bool(self.stream_secret)
        # Who speaks: OpenAI (default) or Deepgram's Hindi voice (AGENT_TTS=deepgram).
        self.speech = Settings(env)
        # The greeting is rendered once per user name and voice, then played
        # instantly. Kept in the data folder, beside the database (a volume in Docker).
        self.greetings = GreetingCache(self.speech, self.secrets_file.parent / "greetings")

    @property
    def openai_url(self) -> str:
        return f"wss://api.openai.com/v1/realtime?model={self.model}"

    def rules_api(self) -> SaathiAPI:
        return SaathiAPI(self.api_url, self.api_token)


async def run_call(cfg: Config, *, api, from_number: str, stream_sid: str, to_phone, from_phone,
                   recordings_dir=None, greeting: bool = True, log=print,
                   observe=None, observe_tts=None, alongside=None, hang_up=None) -> CallSession:
    """Runs one call until it ends, and returns its session.

    to_phone(msg)    async; what the session sends to the phone (media, clear, mark).
    from_phone       async iterator of what the phone sends (media, mark, stop), as dicts.
    observe(ev)      optional, async; sees each OpenAI event before the session does.
    observe_tts(raw) optional; sees each Deepgram message before the session does.
    alongside(session, send_openai)
                     optional coroutine run for the length of the call (testAgent's caller).
    hang_up()        optional, async; ends the phone side. It runs as soon as the call is
                     over, before the OpenAI and Deepgram connections are closed, so the
                     caller never waits on them in silence.
    """
    async with contextlib.AsyncExitStack() as stack:
        # The greeting plays first, while OpenAI and Deepgram connect: until
        # they are up, what the call sends them waits here, in order.
        links = {"openai": None, "tts": None}
        waiting = {"openai": [], "tts": []}

        def sender(name):
            async def send(m):
                if links[name] is None:
                    waiting[name].append(m)
                else:
                    await links[name].send(json.dumps(m))
            return send

        async def link(name, url, headers):
            # close_timeout: at the end of a call, wait at most a second for the
            # service to confirm the close (the default is 10 s per connection).
            ws = await stack.enter_async_context(
                connect(url, additional_headers=headers, max_size=None, ssl=tls_context(),
                        close_timeout=1))
            for m in waiting[name]:
                await ws.send(json.dumps(m))
            waiting[name].clear()
            links[name] = ws

        speech = cfg.speech
        session = CallSession(
            api,
            send_openai=sender("openai"),
            send_exotel=to_phone,
            stream_sid=stream_sid,
            model=cfg.model,
            voice=cfg.voice,
            transcribe_model=cfg.transcribe_model,
            recordings_dir=recordings_dir,
            log=log,
            send_tts=sender("tts") if speech.deepgram else None,
            greeting_audio=cfg.greetings.get if greeting else None,
            tts_gender=speech.gender,
        )
        connecting = [link("openai", cfg.openai_url, {"Authorization": f"Bearer {cfg.api_key}"})]
        if speech.deepgram:
            connecting.append(link("tts", *speech.deepgram_ws()))
        # The rules lookup and the greeting run alongside the connections.
        await asyncio.gather(session.begin(from_number), *connecting)
        openai, tts = links["openai"], links["tts"]
        log(f"OpenAI session open ({cfg.model}), speaking: {speech.voice_name}")
        if session.ended:  # declined before a word was said (a blocked number)
            await session.close()
            if hang_up:
                await hang_up()
            return session

        async def phone_to_session():
            async for msg in from_phone:
                await session.on_exotel(msg)
                if session.ended:
                    return

        async def openai_to_session():
            async for raw in openai:
                ev = json.loads(raw)
                if observe:
                    await observe(ev)
                await session.on_openai(ev)

        async def tts_to_session():
            async for raw in tts:
                if observe_tts:
                    observe_tts(raw)
                if isinstance(raw, bytes):
                    await session.on_tts_audio(raw)
                else:
                    await session.on_tts_event(json.loads(raw))

        async def watchdog():
            # Ends the call when the goodbye has played, and asks "are you
            # there?" when the line goes quiet.
            while not session.should_end():
                await session.tick()
                await asyncio.sleep(0.2)

        loops = [phone_to_session(), openai_to_session(), watchdog()]
        if tts:
            loops.append(tts_to_session())
        if alongside:
            loops.append(alongside(session, sender("openai")))
        tasks = [asyncio.create_task(c) for c in loops]
        try:
            done, pending = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
            for t in pending:
                t.cancel()
            for t in done:
                if not t.cancelled() and t.exception():
                    log(f"[error] {t.exception()!r}")
        finally:
            await session.close()
            if hang_up:
                await hang_up()
        return session
