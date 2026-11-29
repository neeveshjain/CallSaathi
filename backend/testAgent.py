"""
Talk to the CallSaathi agent from this computer, with no phone and no Exotel.

It runs the real CallSession from call_logic.py: the same instructions, tools,
`decide` flow, silence checks and barge-in as a phone call. Only Exotel is
replaced, by your microphone and speaker (or by typed text), and audio is kept
at 8 kHz so you hear what a caller hears.

    backend/.venv/bin/pip install -r backend/requirements-test.txt   # once, for voice

    # Speak to it (use headphones; see --barge-in)
    backend/.venv/bin/python backend/testAgent.py talk

    # Type as the caller; replies are printed and spoken
    backend/.venv/bin/python backend/testAgent.py chat --no-audio

    # Run a scripted caller, one line per turn, and print a report
    backend/.venv/bin/python backend/testAgent.py script backend/scenarios/scam_cbi.txt

    # Pretend to be a saved contact (numbers from seed/demo.json)
    backend/.venv/bin/python backend/testAgent.py chat --from +919876500011

Rules engine:
- If the Go server is up (`make dev`) and AGENT_API_TOKEN is in .env, `decide`
  is answered by the real rules engine and the call is saved: it shows up in
  the app like a phone call.
- Otherwise, or with --offline, a local copy of the decision order answers and
  nothing is saved. It is close to internal/policy, not identical: it knows no
  user rules or contacts.

Every run is written to backend/test_runs/<time>/: transcript.json (turns,
tool calls, decisions, latencies) and, for voice, call.wav.
"""
import argparse
import asyncio
import base64
import contextlib
import json
import os
import sys
import time
import urllib.request
from datetime import datetime
from pathlib import Path

from dotenv import load_dotenv
from websockets.asyncio.client import connect

import call_logic
from call_logic import CallSession, SaathiAPI, build_instructions, greeting_text
from speech import GreetingCache, Settings, tls_context

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")

API_KEY = os.environ.get("OPENAI_API_KEY", "")
MODEL = os.environ.get("OPENAI_MODEL", "gpt-realtime-2.1")
VOICE = os.environ.get("OPENAI_VOICE", "marin")
TRANSCRIBE_MODEL = os.environ.get("OPENAI_TRANSCRIBE_MODEL", "gpt-4o-mini-transcribe")
RUNS_DIR = Path(__file__).resolve().parent / "test_runs"
SPEECH = Settings()
GREETINGS = GreetingCache(SPEECH, ROOT / "data" / "greetings")



RATE = 8000  # Exotel's rate; what the session sends and expects
FRAME = 320  # 20 ms of 8 kHz 16-bit audio


# ---------- terminal output ----------

def _c(code):
    return (lambda s: f"\033[{code}m{s}\033[0m") if sys.stdout.isatty() else (lambda s: s)


DIM, CYAN, GREEN, YELLOW, RED, BOLD = _c("2"), _c("36"), _c("32"), _c("33"), _c("31"), _c("1")
T0 = time.monotonic()


def say(tag, text, color=lambda s: s):
    print(f"{DIM(f'{time.monotonic() - T0:6.1f}s')} {color(f'{tag:<9}')} {text}", flush=True)


# ---------- the rules engine ----------

class OfflineRules:
    """Stands in for the Go server when it is not running. Follows the
    decision order in internal/policy/evaluate.go for a caller with no saved
    contact and no user rules. Saves nothing."""

    def __init__(self, user_name):
        self.user_name = user_name
        self.base_url, self.token = "(offline)", ""

    def start_call(self, from_number):
        return {
            "call_id": "offline",
            "user": {"name": self.user_name},
            "caller": {"known": False},
            "decision": {"action": "take_message", "rule": "default:unknown"},
            "now": datetime.now().strftime("%A %d %B %Y, %H:%M"),
        }

    def decide(self, call_id, claim):
        cat, scam = claim.get("category") or "unknown", claim.get("scam")
        if scam == "likely":
            return {"action": "end_as_scam", "rule": "order:scam"}
        if scam == "suspicious":
            return {"action": "withhold", "rule": "order:suspicious"}
        if claim.get("claims_identity"):
            return {"action": "withhold", "rule": "order:unverified_identity"}
        if claim.get("urgent"):
            return {"action": "attempt_put_through", "rule": "order:urgent"}
        by_category = {
            "delivery": "attempt_put_through",
            "institution": "attempt_put_through",
            "sales": "decline",
            "robocall": "record_and_classify",
            "wrong_number": "end_politely",
        }
        return {"action": by_category.get(cat, "take_message"), "rule": f"default:{cat}"}

    def add_turn(self, *a):
        return None

    def finish(self, call_id, report):
        return {"outcome": "(offline)"}

    def set_recording(self, call_id):
        return None


class Watched:
    """Wraps the rules engine so every question and answer is printed and kept."""

    def __init__(self, api, log):
        self.api, self.log = api, log

    def __getattr__(self, name):
        return getattr(self.api, name)

    def start_call(self, from_number):
        ctx = self.api.start_call(from_number)
        self.log["start"] = ctx
        if ctx:
            caller = ctx.get("caller") or {}
            who = f"{caller.get('name')} ({caller.get('relation')})" if caller.get("known") else "unknown caller"
            who += f" {from_number}"
            if caller.get("blocked"):
                who += " " + RED("[blocked]")
            say("call", f"user={(ctx.get('user') or {}).get('name') or '(no name)'}  caller={who}  "
                        f"opening={((ctx.get('decision') or {}).get('action'))}", DIM)
        return ctx

    def decide(self, call_id, claim):
        decision = self.api.decide(call_id, claim)
        self.log["decisions"].append({"claim": claim, "decision": decision})
        say("decide", f"{json.dumps(claim)}  ->  {BOLD((decision or {}).get('action'))} "
                      f"[{(decision or {}).get('rule')}]", YELLOW)
        return decision

    def finish(self, call_id, report):
        reply = self.api.finish(call_id, report)
        self.log["finish"] = {"report": report, "reply": reply}
        say("finish", json.dumps(report, ensure_ascii=False), GREEN)
        return reply


def pick_api(args, log):
    url = os.environ.get("SAATHI_API_URL", "http://127.0.0.1:3000")
    token = os.environ.get("AGENT_API_TOKEN", "")
    if not args.offline and token:
        try:
            urllib.request.urlopen(url.rstrip("/") + "/healthz", timeout=2).read()
            print(f"Rules engine: {GREEN('live')} at {url}. This call will be saved and shown in the app.")
            return Watched(SaathiAPI(url, token), log)
        except OSError:
            print(f"Rules engine: Go server not reachable at {url} (start it with `make dev`).")
    elif not args.offline:
        print("Rules engine: AGENT_API_TOKEN is not in .env.")
    print(f"Rules engine: {YELLOW('offline copy')}. Nothing is saved; user rules and contacts are not applied.")
    return Watched(OfflineRules(args.user), log)


# ---------- audio devices ----------

class Speaker:
    """Plays what the agent sends, at 8 kHz, and behaves like Exotel:
    `clear` drops unplayed audio, and a `mark` is echoed back once
    everything queued before it has played."""

    def __init__(self, loop, on_mark, enabled=True):
        self.loop, self.on_mark = loop, on_mark
        self.buf = bytearray()
        self.marks = []  # byte offsets into the stream at which a mark was queued
        self.played = 0
        self.queued = 0
        self.last_sound = 0.0  # when audio last left the speaker
        self.stream = None
        if enabled:
            import sounddevice as sd
            self.stream = sd.RawOutputStream(samplerate=RATE, channels=1, dtype="int16",
                                             blocksize=FRAME // 2, callback=self._fill)
            self.stream.start()

    @property
    def busy(self):
        return len(self.buf) > 0

    @property
    def audible(self):
        """True while the agent can still be heard: the device plays audio
        a little after it leaves our buffer, so keep a short tail."""
        return self.busy or time.monotonic() - self.last_sound < 0.5

    def push(self, pcm: bytes):
        self.buf.extend(pcm)
        self.queued += len(pcm)
        if not self.stream:  # no audio: count it as played at once
            self.played, self.buf = self.queued, bytearray()

    def clear(self):
        self.played += len(self.buf)
        self.buf.clear()
        self._release_marks()

    def mark(self):
        self.marks.append(self.queued)
        self._release_marks()

    def _release_marks(self):
        while self.marks and self.marks[0] <= self.played:
            self.marks.pop(0)
            self.loop.call_soon_threadsafe(self.on_mark)

    def _fill(self, out, frames, _time, _status):
        n = len(out)
        chunk = bytes(self.buf[:n])
        del self.buf[:n]
        self.played += len(chunk)
        if chunk:
            self.last_sound = time.monotonic()
        out[:] = chunk + b"\x00" * (n - len(chunk))
        if self.marks:
            self._release_marks()

    def close(self):
        if self.stream:
            self.stream.stop()
            self.stream.close()


def open_mic(loop, queue):
    import sounddevice as sd

    def cb(indata, _frames, _time, _status):
        loop.call_soon_threadsafe(queue.put_nowait, bytes(indata))

    stream = sd.RawInputStream(samplerate=RATE, channels=1, dtype="int16", blocksize=FRAME // 2, callback=cb)
    stream.start()
    return stream


# ---------- one test call ----------

class TestCall:
    def __init__(self, args):
        self.args = args
        self.log = {"mode": args.mode, "from": args.from_number, "model": MODEL, "started": datetime.now().isoformat(),
                    "turns": [], "decisions": [], "latency_ms": [], "start": None, "finish": None}
        self.api = pick_api(args, self.log)
        self._turn_started = None  # when the caller finished, for reply latency
        self._idle_since = time.monotonic()
        self._awaiting = True  # a reply has been asked for and has not started yet
        self._replying = False

    # Everything the model sends passes through here before the session sees it.
    async def observe(self, ev):
        t = ev.get("type")
        self._idle_since = time.monotonic()
        if t == "response.created":
            self._awaiting = False
            self._replying = True
        if t == "response.output_audio.delta":
            self.first_audio()
        elif t == "input_audio_buffer.speech_started":
            say("…", "caller speaking", DIM)
        elif t == "input_audio_buffer.speech_stopped":
            self._turn_started = time.monotonic()
            self._replying = False
        elif t == "conversation.item.input_audio_transcription.completed":
            text = (ev.get("transcript") or "").strip()
            self.log["turns"].append({"who": "caller", "text": text})
            say("CALLER", text, CYAN)
        elif t in ("response.output_audio_transcript.done", "response.output_text.done"):
            text = (ev.get("transcript") or ev.get("text") or "").strip()
            self.log["turns"].append({"who": "agent", "text": text})
            say("AGENT", text, GREEN)
        elif t == "response.function_call_arguments.done" and ev.get("name") not in ("decide", "finish_call"):
            say("tool", f"{ev.get('name')} {ev.get('arguments')}", YELLOW)
        # Errors are printed by the session's own log.

    def first_audio(self):
        # Only audio from a reply begun after the caller's turn counts.
        if self._turn_started is not None and self._replying:
            ms = int((time.monotonic() - self._turn_started) * 1000)
            self.log["latency_ms"].append(ms)
            say("latency", f"{ms} ms from caller to first agent audio", DIM)
            self._turn_started = None

    async def run(self):
        if not API_KEY:
            sys.exit("OPENAI_API_KEY is missing from the .env file in the repo root.")
        text_mode = self.args.mode in ("chat", "script")
        if text_mode:
            # Typing is slow: switch off "are you still there?" so it does not talk over you.
            call_logic.SILENCE_SECONDS = 10 ** 9

        loop = asyncio.get_running_loop()
        if SPEECH.problem:
            print(YELLOW(SPEECH.problem))
        async with contextlib.AsyncExitStack() as stack:
            speaker = Speaker(loop, on_mark=lambda: asyncio.ensure_future(
                self.session.on_exotel({"event": "mark"})), enabled=not self.args.no_audio)
            stack.callback(speaker.close)

            async def to_exotel(m):  # the session talking to "the phone"
                if m["event"] == "media":
                    pcm = base64.b64decode(m["media"]["payload"])
                    if not speaker.queued:
                        say("answer", f"first audio {int((time.monotonic() - t_call) * 1000)} ms after "
                                      f"the call connected"
                                      f"{' (pre-rendered greeting)' if self.session.greeted_instantly else ''}",
                            DIM)
                    speaker.push(pcm)
                elif m["event"] == "clear":
                    speaker.clear()
                elif m["event"] == "mark":
                    speaker.mark()

            # As in agent.py: the greeting plays while OpenAI and Deepgram connect;
            # messages for them wait until they are up.
            links, waiting = {"openai": None, "tts": None}, {"openai": [], "tts": []}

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

            self.session = CallSession(
                self.api, send_openai=sender("openai"), send_exotel=to_exotel,
                stream_sid="test", model=MODEL, voice=VOICE,
                transcribe_model=TRANSCRIBE_MODEL, recordings_dir=None, log=lambda s: say("session", s, DIM),
                send_tts=sender("tts") if SPEECH.deepgram else None,
                greeting_audio=None if self.args.no_greeting_cache else GREETINGS.get, tts_gender=SPEECH.gender,
            )
            print(DIM(f"Model {MODEL}, speaking: {SPEECH.voice_name}. Ctrl-C to hang up.\n"))
            t_call = time.monotonic()
            connecting = [link("openai", f"wss://api.openai.com/v1/realtime?model={MODEL}",
                               {"Authorization": f"Bearer {API_KEY}"})]
            if SPEECH.deepgram:
                connecting.append(link("tts", *SPEECH.deepgram_ws()))
            await asyncio.gather(self.session.begin(self.args.from_number), *connecting)
            ws, tts = links["openai"], links["tts"]
            if self.session.greeted_instantly:
                self._awaiting = False  # no model reply is coming: the greeting was pre-rendered
            if self.session.ended:
                say("call", "ended before the greeting (blocked number)", RED)
                return

            async def from_tts():
                if not tts:
                    return await asyncio.Future()
                async for raw in tts:
                    if isinstance(raw, bytes):
                        self.first_audio()
                        await self.session.on_tts_audio(raw)
                    else:
                        ev = json.loads(raw)
                        await self.session.on_tts_event(ev)

            async def from_openai():
                async for raw in ws:
                    ev = json.loads(raw)
                    await self.observe(ev)
                    await self.session.on_openai(ev)

            async def watchdog():
                while not self.session.should_end():
                    await self.session.tick()
                    await asyncio.sleep(0.2)
                say("call", "agent ended the call", DIM)

            caller = {"talk": self.talk, "chat": self.chat, "script": self.script}[self.args.mode]
            tasks = [asyncio.create_task(x) for x in (from_openai(), from_tts(), watchdog(), caller(ws, speaker))]
            try:
                done, pending = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
                for t in pending:
                    t.cancel()
                for t in done:
                    if not t.cancelled() and t.exception():
                        say("error", repr(t.exception()), RED)
            finally:
                await self.session.close()
                await asyncio.sleep(0.3)

    # -- the caller, three ways --

    async def talk(self, ws, speaker):
        """Your microphone is the caller. Without --barge-in the mic is muted
        while the agent speaks, so laptop speakers do not echo into it."""
        queue = asyncio.Queue()
        mic = open_mic(asyncio.get_running_loop(), queue)
        note = "you can interrupt it" if self.args.barge_in else "mic muted while it speaks; --barge-in with headphones"
        print(DIM(f"Listening on the default microphone ({note}).\n"))
        silence = b"\x00" * FRAME
        try:
            while not self.session.ended:
                pcm = await queue.get()
                if speaker.audible and not self.args.barge_in:
                    pcm = silence[:len(pcm)]
                await self.session.on_exotel({"event": "media",
                                              "media": {"payload": base64.b64encode(pcm).decode()}})
        finally:
            mic.stop()
            mic.close()

    async def _send_text(self, ws, text):
        self.log["turns"].append({"who": "caller", "text": text})
        say("CALLER", text, CYAN)
        await self.session._turn("caller", text)
        await ws.send(json.dumps({"type": "conversation.item.create", "item": {
            "type": "message", "role": "user", "content": [{"type": "input_text", "text": text}]}}))
        self._awaiting = True
        self._replying = False
        await ws.send(json.dumps({"type": "response.create"}))
        self._turn_started = time.monotonic()

    async def _wait_until_quiet(self, speaker, quiet=1.5, limit=30):
        """Waits for the agent to finish its turn, including any tool calls."""
        start = time.monotonic()
        while time.monotonic() - start < limit and not self.session.should_end():
            busy = self._awaiting or self.session._responding or speaker.busy
            if not busy and time.monotonic() - self._idle_since > quiet:
                return
            await asyncio.sleep(0.1)

    async def chat(self, ws, speaker):
        print(DIM("Type what the caller says. Empty line to wait, /quit to hang up.\n"))
        await self._wait_until_quiet(speaker)
        while not self.session.should_end():
            line = await asyncio.to_thread(input, "you> ")
            if line.strip() in ("/quit", "/q"):
                return
            if line.strip():
                await self._send_text(ws, line.strip())
            await self._wait_until_quiet(speaker)

    async def script(self, ws, speaker):
        lines = [l.strip() for l in Path(self.args.file).read_text().splitlines()
                 if l.strip() and not l.lstrip().startswith("#")]
        await self._wait_until_quiet(speaker)
        for line in lines:
            if self.session.should_end():
                say("script", f"agent ended the call before: {line!r}", YELLOW)
                break
            await self._send_text(ws, line)
            await self._wait_until_quiet(speaker)
        await self._wait_until_quiet(speaker, quiet=2.5)

    # -- report --

    def save(self):
        out = RUNS_DIR / datetime.now().strftime("%Y%m%d-%H%M%S")
        out.mkdir(parents=True, exist_ok=True)
        (out / "transcript.json").write_text(json.dumps(self.log, indent=2, ensure_ascii=False, default=str))
        if self.args.mode == "talk" and hasattr(self, "session") and not self.session.recorder.empty():
            self.session.recorder.save(out / "call.wav")
        lat = self.log["latency_ms"]
        print("\n" + BOLD("Summary"))
        print(f"  turns      {len(self.log['turns'])}")
        for d in self.log["decisions"]:
            print(f"  decide     {d['claim']} -> {(d['decision'] or {}).get('action')} [{(d['decision'] or {}).get('rule')}]")
        fin = (self.log.get("finish") or {}).get("report")
        print(f"  finish     {json.dumps(fin, ensure_ascii=False) if fin else RED('finish_call was never called')}")
        if lat:
            print(f"  latency    median {sorted(lat)[len(lat) // 2]} ms, worst {max(lat)} ms over {len(lat)} replies")
        print(f"  saved      {out}")


def main():
    p = argparse.ArgumentParser(description="Talk to the CallSaathi agent without a phone.")
    p.add_argument("mode", choices=["talk", "chat", "script"], nargs="?", default="talk",
                   help="talk: microphone; chat: type; script: lines from a file")
    p.add_argument("file", nargs="?", help="script mode: a text file, one caller line per line (# for comments)")
    p.add_argument("--from", dest="from_number", default=None,
                   help="the caller's number (default: a new random number each run, so an earlier scam "
                        "or block does not follow you); a saved contact's number makes them known")
    p.add_argument("--offline", action="store_true", help="never use the Go server, even if it is running")
    p.add_argument("--user", default="Rohan", help="the phone owner's name, offline only (live uses the app's)")
    p.add_argument("--no-audio", action="store_true", help="chat/script: do not play the agent's voice")
    p.add_argument("--barge-in", action="store_true",
                   help="talk: keep the mic open while the agent speaks (headphones only)")
    p.add_argument("--show-prompt", action="store_true", help="print the agent's instructions and exit")
    p.add_argument("--no-greeting-cache", action="store_true",
                   help="let the model speak the greeting, as before, instead of the pre-rendered audio")
    args = p.parse_args()
    if not args.from_number:
        import random
        args.from_number = f"+9198{random.randint(0, 99_999_999):08d}"

    if args.show_prompt:
        print(build_instructions(args.user, None, datetime.now().strftime("%A %d %B %Y, %H:%M"),
                                 hindi_voice=SPEECH.deepgram, voice_gender=SPEECH.gender))
        print("\n--- greeting (pre-rendered) ---\n" + greeting_text(args.user, hindi=SPEECH.deepgram, gender=SPEECH.gender))
        return
    if args.mode == "script" and not args.file:
        p.error("script mode needs a file")
    if args.mode == "talk" and args.no_audio:
        p.error("talk mode needs audio")

    call = TestCall(args)
    try:
        asyncio.run(call.run())
    except KeyboardInterrupt:
        print(DIM("\nHung up."))
    finally:
        call.save()


if __name__ == "__main__":
    main()
