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
import hmac
import json
import os
from http import HTTPStatus
from urllib.parse import parse_qs, urlsplit

from websockets.asyncio.server import serve

from call_runner import Config, run_call

# Every setting, read once and shared with testAgent.py (see call_runner.py).
CFG = Config()

# Without a key the agent still starts, so the rest of the system comes up
# with one command; it refuses calls and says why.
API_KEY = CFG.api_key
KEY_NOT_SET = (
    "Key not set: OPENAI_API_KEY. The voice agent is running but cannot answer calls. "
    "Add OPENAI_API_KEY=sk-... to the .env file in the repo root and start it again."
)

PORT = int(os.environ.get("AGENT_PORT", "7860"))
# With STREAM_KEY_REQUIRED=on, a call is accepted only from
# wss://<tunnel-host>/ws?key=<STREAM_SECRET>.
STREAM_SECRET = CFG.stream_secret
KEY_REQUIRED = CFG.key_required
SPEECH = CFG.speech
API = CFG.rules_api()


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

    async def from_exotel():
        async for raw in exotel:
            yield json.loads(raw)

    try:
        await run_call(
            CFG, api=API, from_number=from_number, stream_sid=stream_sid,
            to_phone=lambda m: exotel.send(json.dumps(m)), from_phone=from_exotel(),
            recordings_dir=CFG.recordings_dir,
            # Closing the stream hands the call back to the Exotel flow.
            hang_up=exotel.close,
        )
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
