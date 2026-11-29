"""
Text-to-speech outside the live conversation: the pre-rendered greeting, and
the settings for Deepgram's streaming voice.

The greeting is the same sentence on every call to a user, so it is rendered
once, kept on disk, and played the moment a call connects, with no model round
trip. call_logic.py stays free of network code; this module is the network
half that agent.py and testAgent.py hand to it.
"""
import hashlib
import json
import os
import ssl
import urllib.parse
import urllib.request
from pathlib import Path

from call_logic import Downsample24kTo8k

DEEPGRAM_API = "api.deepgram.com"


def tls_context() -> ssl.SSLContext:
    """python.org Python on macOS has no trusted certificates until
    "Install Certificates.command" is run. Fall back to certifi, then to the
    system bundle, so HTTPS and WSS work either way."""
    ctx = ssl.create_default_context()
    if ctx.cert_store_stats().get("x509_ca"):
        return ctx
    try:
        import certifi
        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        pass
    for path in ("/etc/ssl/cert.pem", "/opt/homebrew/etc/openssl@3/cert.pem"):
        if os.path.exists(path):
            return ssl.create_default_context(cafile=path)
    return ctx


class Settings:
    """Which voice speaks, from .env.

    AGENT_TTS=deepgram   Deepgram speaks (DEEPGRAM_API_KEY, DEEPGRAM_VOICE,
                         DEEPGRAM_EXPRESSIVITY); OpenAI only listens and thinks.
    AGENT_TTS=openai     OpenAI Realtime speaks (the default).
    """

    def __init__(self, env=os.environ):
        self.openai_key = env.get("OPENAI_API_KEY", "")
        self.openai_voice = env.get("OPENAI_VOICE", "marin")
        self.deepgram_key = env.get("DEEPGRAM_API_KEY", "")
        self.deepgram_voice = env.get("DEEPGRAM_VOICE", "flux-pallavi-hi")
        self.expressivity = env.get("DEEPGRAM_EXPRESSIVITY", "0")
        wanted = env.get("AGENT_TTS", "openai").strip().lower()
        self.deepgram = wanted == "deepgram" and bool(self.deepgram_key)
        self.problem = ("AGENT_TTS=deepgram but DEEPGRAM_API_KEY is missing: OpenAI will speak"
                        if wanted == "deepgram" and not self.deepgram_key else "")

    # Deepgram's male Hindi voices; every other Hindi voice is female.
    MALE = {"ajay", "arjun", "nikhil", "rahul", "rajesh", "vikram", "naveen"}

    @property
    def gender(self) -> str:
        parts = self.deepgram_voice.split("-")
        return "male" if len(parts) > 1 and parts[1] in self.MALE else "female"

    @property
    def voice_name(self) -> str:
        return f"deepgram {self.deepgram_voice}" if self.deepgram else f"openai {self.openai_voice}"

    def deepgram_ws(self) -> tuple[str, dict]:
        """URL and headers for Deepgram's streaming voice, 8 kHz 16-bit: what Exotel plays."""
        q = urllib.parse.urlencode({"model": self.deepgram_voice, "encoding": "linear16",
                                    "sample_rate": 8000, "expressivity": self.expressivity})
        return f"wss://{DEEPGRAM_API}/v2/speak?{q}", {"Authorization": f"Token {self.deepgram_key}"}


def _post(url: str, headers: dict, body: dict, timeout=20) -> bytes:
    req = urllib.request.Request(url, data=json.dumps(body).encode(),
                                 headers={**headers, "Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=timeout, context=tls_context()) as resp:
        return resp.read()


def render(text: str, s: Settings) -> bytes:
    """One sentence as 8 kHz 16-bit mono PCM, in the voice that speaks the call."""
    if s.deepgram:
        q = urllib.parse.urlencode({"model": s.deepgram_voice, "expressivity": s.expressivity,
                                    "encoding": "linear16", "sample_rate": 8000, "container": "none"})
        return _post(f"https://{DEEPGRAM_API}/v2/speak?{q}",
                     {"Authorization": f"Token {s.deepgram_key}"}, {"text": text})
    pcm24 = _post("https://api.openai.com/v1/audio/speech", {"Authorization": f"Bearer {s.openai_key}"},
                  {"model": "gpt-4o-mini-tts", "voice": s.openai_voice, "input": text,
                   "response_format": "pcm"})
    return Downsample24kTo8k().process(pcm24)


class GreetingCache:
    """Rendered greetings on disk, one file per (voice, text). The first call
    with a new greeting pays for one synthesis; every call after plays at once.
    Returns None if the audio cannot be had, and the model greets instead."""

    def __init__(self, settings: Settings, cache_dir, log=print):
        self.s, self.dir, self.log = settings, Path(cache_dir), log

    def _path(self, text: str) -> Path:
        h = hashlib.sha1(f"{self.s.voice_name}\n{text}".encode()).hexdigest()[:16]
        return self.dir / f"greeting-{h}.pcm"

    def get(self, text: str) -> bytes | None:
        path = self._path(text)
        if path.exists():
            return path.read_bytes()
        try:
            pcm = render(text, self.s)
        except Exception as e:  # never let the greeting cost the call
            self.log(f"[greeting] not rendered ({type(e).__name__}): the model will greet")
            return None
        self.dir.mkdir(parents=True, exist_ok=True)
        path.write_bytes(pcm)
        return pcm
