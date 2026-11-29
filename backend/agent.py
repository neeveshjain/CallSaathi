"""
CallSaathi voice agent.

Phone call -> Exotel Voicebot -> this server -> OpenAI Realtime -> AI voice back to the caller.

This file only moves audio between the two WebSockets. What the agent is
told, what it asks the rules engine and what gets saved is in call_logic.py.

Run (from the repo root):
  pip install -r backend/requirements.txt
  make dev        # the Go server: rules, storage, and the app's API
  make agent      # this file
  make tunnel     # cloudflared tunnel --url http://localhost:7860
  Voicebot applet URL: wss://<tunnel-host>/ws

Settings come from the .env file in the repo root: OPENAI_API_KEY,
AGENT_API_TOKEN and SAATHI_API_URL. Never put a key in this file.
"""
import asyncio
import contextlib
import hmac
import json
import os
from http import HTTPStatus
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from dotenv import load_dotenv
from websockets.asyncio.client import connect
from websockets.asyncio.server import serve

from call_logic import CallSession, SaathiAPI, load_generated_secrets
from speech import GreetingCache, Settings, tls_context

# One secrets file for the whole project: the .env in the repo root.
ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")
# With no .env, the Go server makes the token this agent shares with it and
# keeps it beside the database (see internal/config/secrets.go).
_db = Path(os.environ.get("DB_PATH") or "data/saathi.db")
SECRETS_FILE = Path(os.environ.get("SECRETS_FILE") or (_db if _db.is_absolute() else ROOT / _db).parent / "secrets.env")
load_generated_secrets(SECRETS_FILE, os.environ)

# Without a key the agent still starts, so the rest of the system comes up
# with one command; it refuses calls and says why.
API_KEY = os.environ.get("OPENAI_API_KEY", "")
KEY_NOT_SET = (
    "Key not set: OPENAI_API_KEY. The voice agent is running but cannot answer calls. "
    "Add OPENAI_API_KEY=sk-... to the .env file in the repo root and start it again."
)

PORT = int(os.environ.get("AGENT_PORT", "7860"))
MODEL = os.environ.get("OPENAI_MODEL", "gpt-realtime-2.1")
VOICE = os.environ.get("OPENAI_VOICE", "marin")
# Turns the caller's speech into text for the call log. Set it to an empty
# value to switch transcripts of the caller off.
TRANSCRIBE_MODEL = os.environ.get("OPENAI_TRANSCRIBE_MODEL", "gpt-4o-mini-transcribe")
OPENAI_URL = f"wss://api.openai.com/v1/realtime?model={MODEL}"

# Where each call's audio is written; the Go server serves it from here.
RECORDINGS_DIR = Path(os.environ.get("RECORDINGS_DIR", "data/recordings"))
if not RECORDINGS_DIR.is_absolute():
    RECORDINGS_DIR = Path(__file__).resolve().parent.parent / RECORDINGS_DIR
# With STREAM_KEY_REQUIRED=on, a call is accepted only from
# wss://<tunnel-host>/ws?key=<STREAM_SECRET>.
STREAM_SECRET = os.environ.get("STREAM_SECRET", "")
KEY_REQUIRED = os.environ.get("STREAM_KEY_REQUIRED", "") == "on" and bool(STREAM_SECRET)

# Who speaks: OpenAI (default) or Deepgram's Hindi voice (AGENT_TTS=deepgram).
SPEECH = Settings()
# The greeting is rendered once per user name and voice, then played instantly.
# Kept in the data folder, beside the database (a volume in Docker).
GREETINGS = GreetingCache(SPEECH, SECRETS_FILE.parent / "greetings")

API = SaathiAPI(os.environ.get("SAATHI_API_URL", "http://127.0.0.1:3000"),
                os.environ.get("AGENT_API_TOKEN", ""))


async def handle_call(exotel):
    print("\n=== Call connected ===")

    # Wait for Exotel's 'start' event, which carries the stream id we must send back.
    stream_sid, from_number = None, ""
    async for raw in exotel:
        msg = json.loads(raw)
        if msg.get("event") == "start":
            start = msg.get("start", {})
            stream_sid = start.get("stream_sid") or msg.get("stream_sid")
            from_number = start.get("from") or ""
            break
    if not stream_sid:
        return

    try:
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
                ws = await stack.enter_async_context(
                    connect(url, additional_headers=headers, max_size=None, ssl=tls_context()))
                for m in waiting[name]:
                    await ws.send(json.dumps(m))
                waiting[name].clear()
                links[name] = ws

            session = CallSession(
                API,
                send_openai=sender("openai"),
                send_exotel=lambda m: exotel.send(json.dumps(m)),
                stream_sid=stream_sid,
                model=MODEL,
                voice=VOICE,
                transcribe_model=TRANSCRIBE_MODEL,
                recordings_dir=RECORDINGS_DIR,
                send_tts=sender("tts") if SPEECH.deepgram else None,
                greeting_audio=GREETINGS.get, tts_gender=SPEECH.gender,
            )
            connecting = [link("openai", OPENAI_URL, {"Authorization": f"Bearer {API_KEY}"})]
            if SPEECH.deepgram:
                connecting.append(link("tts", *SPEECH.deepgram_ws()))
            # The rules lookup and the greeting run alongside the connections.
            await asyncio.gather(session.begin(from_number), *connecting)
            openai, tts = links["openai"], links["tts"]
            print(f"OpenAI session open ({MODEL}), speaking: {SPEECH.voice_name}")

            async def phone_to_openai():
                async for raw in exotel:
                    await session.on_exotel(json.loads(raw))
                    if session.ended:
                        return

            async def openai_to_phone():
                async for raw in openai:
                    await session.on_openai(json.loads(raw))

            async def watchdog():
                # Ends the call when the goodbye has played, and asks "are
                # you there?" when the line goes quiet.
                while not session.should_end():
                    await session.tick()
                    await asyncio.sleep(0.2)

            async def tts_to_phone():
                async for raw in tts:
                    if isinstance(raw, bytes):
                        await session.on_tts_audio(raw)
                    else:
                        await session.on_tts_event(json.loads(raw))

            loops = [phone_to_openai, openai_to_phone, watchdog] + ([tts_to_phone] if tts else [])
            tasks = [asyncio.create_task(t()) for t in loops]
            done, pending = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
            for t in pending:
                t.cancel()
            for t in done:
                if not t.cancelled() and t.exception():
                    print(f"\n[error] {t.exception()}")
            await session.close()

    except Exception as e:  # keep the server alive whatever one call does
        print(f"\n[error] {e}")
    finally:
        # Closing the stream hands the call back to the Exotel flow, which
        # ends it or moves on to its next step.
        await exotel.close()
        print("=== Call ended ===")


async def before_call(connection, request):
    """Runs on every request, before it becomes a call.

    Three kinds of request arrive here:
    - Exotel's stream (a WebSocket upgrade): let through, after the key
      check when STREAM_KEY_REQUIRED=on.
    - Exotel's Passthru applet asking "/passthru": answered 200 to connect
      the caller to the user, 302 to end the call. The Go server decides.
    - Exotel's Connect applet asking "/dial" whom to ring: answered with
      the user's number, which the app gave the server. It is not in any
      settings file, and is given only for a call being put through.
    - Anything else (a browser, a health check): told the agent is running.
    """
    url = urlsplit(request.path)
    query = parse_qs(url.query)

    if "websocket" in request.headers.get("Upgrade", "").lower():
        if not API_KEY:
            print("[ws] refused: OPENAI_API_KEY is not set")
            return connection.respond(HTTPStatus.SERVICE_UNAVAILABLE, KEY_NOT_SET + "\n")
        if KEY_REQUIRED and not hmac.compare_digest(query.get("key", [""])[0], STREAM_SECRET):
            print("[ws] refused: missing or wrong key")
            return connection.respond(HTTPStatus.UNAUTHORIZED, "unauthorized\n")
        return None

    if url.path.rstrip("/") == "/passthru":
        from_number = (query.get("CallFrom") or query.get("From") or [""])[0]
        connect_now = await asyncio.to_thread(API.should_connect, from_number)
        print(f"[passthru] {'connect to the user' if connect_now else 'do not connect'}")
        if connect_now:
            return connection.respond(HTTPStatus.OK, "connect\n")
        return connection.respond(HTTPStatus.FOUND, "end\n")

    if url.path.rstrip("/") == "/dial":
        from_number = (query.get("CallFrom") or query.get("From") or [""])[0]
        to = await asyncio.to_thread(API.dial_number, from_number)
        print(f"[dial] {'number given' if to else 'nothing to ring'}")
        if to:
            return connection.respond(HTTPStatus.OK, to)
        return connection.respond(HTTPStatus.NOT_FOUND, "")

    print(f"[http] plain request for {url.path}: not a call (Exotel must use wss://<tunnel-host>/ws)")
    return connection.respond(
        HTTPStatus.OK,
        "CallSaathi agent is running. Calls connect here over wss://.\n"
        + ("" if API_KEY else KEY_NOT_SET + "\n"),
    )


async def main():
    async with serve(
        handle_call, "0.0.0.0", PORT, max_size=None, process_request=before_call
    ):
        print(f"CallSaathi agent listening on port {PORT}")
        if not API_KEY:
            print(f"  {KEY_NOT_SET}")
        print(f"  tunnel:  cloudflared tunnel --url http://localhost:{PORT}")
        print(f"  key:     {'required (?key=...)' if KEY_REQUIRED else 'not required'}")
        print(f"  voice:   {SPEECH.voice_name}{'  (' + SPEECH.problem + ')' if SPEECH.problem else ''}")
        print(f"  rules:   {API.base_url} ({'token set' if API.token else 'NO AGENT_API_TOKEN: calls will not be saved. Start the Go server first (make dev)'})")
        await asyncio.Future()


if __name__ == "__main__":
    asyncio.run(main())
