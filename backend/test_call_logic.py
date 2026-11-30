"""Runs whole calls through CallSession with no phone, key or network.

    python3 -m unittest discover -s backend
"""
import asyncio
import base64
import json
import tempfile
import unittest
import wave
from array import array
from pathlib import Path

from call_logic import (
    CHUNK,
    CallSession,
    Downsample24kTo8k,
    Recorder,
    SaathiAPI,
    build_instructions,
    for_hindi_voice,
    clean_claim,
    greeting_instruction,
    instruction_for,
    upsample_8k_to_24k,
)


class FakeAPI:
    """Stands in for the Go server and remembers what it was told."""

    def __init__(self, start=None, decision=None):
        self.start = start
        self.decision = decision
        self.turns, self.decides, self.finishes, self.recordings = [], [], [], []

    def start_call(self, from_number):
        self.from_number = from_number
        return self.start

    def add_turn(self, call_id, speaker, text):
        self.turns.append((speaker, text))

    def decide(self, call_id, claim):
        self.decides.append(claim)
        return self.decision

    def finish(self, call_id, report):
        self.finishes.append(report)
        return {"outcome": "message"}

    def set_recording(self, call_id):
        self.recordings.append(call_id)


START = {
    "call_id": "call-1",
    "user": {"name": "Rohan", "language": "en"},
    "caller": {"known": False, "priority": False, "blocked": False},
    "decision": {"action": "take_message", "outcome": "message", "rule": "default:unknown"},
}


class Clock:
    def __init__(self):
        self.t = 100.0

    def __call__(self):
        return self.t


def session(api, clock=None, recordings_dir=None):
    to_openai, to_exotel = [], []

    async def send_openai(m):
        to_openai.append(m)

    async def send_exotel(m):
        to_exotel.append(m)

    s = CallSession(api, send_openai, send_exotel, "stream-1", model="m", voice="v",
                    transcribe_model="t", recordings_dir=recordings_dir, clock=clock or Clock(),
                    log=lambda *_: None)
    return s, to_openai, to_exotel


def run(coro):
    return asyncio.run(coro)


def tool_call(name, args, call_id="tc1"):
    return {"type": "response.function_call_arguments.done", "name": name,
            "call_id": call_id, "arguments": json.dumps(args)}


class AudioTest(unittest.TestCase):
    def test_upsample_triples_the_samples(self):
        pcm = array("h", [0, 300, 600]).tobytes()
        out = array("h", upsample_8k_to_24k(pcm))
        self.assertEqual(len(out), 9)
        self.assertEqual(list(out[:4]), [0, 100, 200, 300])

    def test_downsample_keeps_leftovers_between_chunks(self):
        down = Downsample24kTo8k()
        first = array("h", down.process(array("h", [3, 3, 3, 9, 9]).tobytes()))
        second = array("h", down.process(array("h", [9, 30]).tobytes()))
        self.assertEqual(list(first), [3])
        self.assertEqual(list(second), [9])
        self.assertEqual(len(down.carry), 1)

    def test_round_trip_keeps_the_length(self):
        pcm = array("h", range(0, 1600, 10)).tobytes()
        back = Downsample24kTo8k().process(upsample_8k_to_24k(pcm))
        self.assertEqual(len(back), len(pcm))


class InstructionsTest(unittest.TestCase):
    def test_the_agent_is_told_its_limits(self):
        text = build_instructions("Rohan", None)
        for must in ("Rohan's AI assistant", "AI assistant if anyone asks", "at most two follow-up",
                     "OTP", "Never say where Rohan is", "call the `decide` tool"):
            self.assertIn(must, text)

    def test_with_no_name_from_the_app_the_greeting_names_nobody(self):
        text = greeting_instruction("")
        self.assertIn("this is an AI assistant answering this phone", text)
        self.assertNotIn("Rohan", text)
        self.assertIn("Neevesh's AI assistant", greeting_instruction("Neevesh"))

    def test_a_saved_caller_may_be_greeted_by_name(self):
        text = build_instructions("Rohan", {"known": True, "name": "Rahul Mehta", "relation": "Friend"})
        self.assertIn("saved as Rahul Mehta (Friend)", text)
        self.assertNotIn("saved as", build_instructions("Rohan", {"known": False}))

    def test_claims_are_reduced_to_what_the_rules_engine_knows(self):
        self.assertEqual(
            clean_claim({"category": "sales", "urgent": 1, "scam": "likely", "extra": "x"}),
            {"category": "sales", "urgent": True, "claims_identity": False, "scam": "likely"},
        )
        self.assertEqual(clean_claim({"category": "nonsense", "scam": "none"})["category"], "")
        self.assertEqual(clean_claim({"category": "unknown"})["scam"], "")

    def test_each_decision_becomes_an_instruction(self):
        self.assertIn("isn't interested", instruction_for({"action": "decline"}, "Rohan"))
        self.assertIn("This call is being ended", instruction_for({"action": "end_as_scam"}, "Rohan"))
        custom = instruction_for(
            {"action": "deliver_custom_message", "text": "He will ring at lunch", "then": "take_message"}, "Rohan")
        self.assertIn("He will ring at lunch", custom)
        self.assertIn("take a message", custom)
        # With the server down, or an action it does not know, it takes a message.
        self.assertIn("take a message", instruction_for(None, "Rohan"))
        self.assertIn("take a message", instruction_for({"action": "teleport"}, "Rohan"))


class CallTest(unittest.TestCase):
    def test_start_configures_audio_first_then_greets_honestly(self):
        api = FakeAPI(start=START)
        s, to_openai, _ = session(api)
        run(s.begin("09876543210"))
        self.assertEqual(api.from_number, "09876543210")
        self.assertEqual([m["type"] for m in to_openai],
                         ["session.update", "session.update", "session.update", "response.create"])
        self.assertIn("audio", to_openai[0]["session"])
        self.assertNotIn("tools", to_openai[0]["session"])
        self.assertEqual([t["name"] for t in to_openai[1]["session"]["tools"]], ["decide", "finish_call"])
        greeting = to_openai[3]["response"]["instructions"]
        self.assertIn("Rohan's AI assistant on a recorded line", greeting)

    def test_it_still_answers_when_the_go_server_is_down(self):
        s, to_openai, _ = session(FakeAPI(start=None))
        run(s.begin("123"))
        self.assertIsNone(s.call_id)
        self.assertEqual(to_openai[-1]["type"], "response.create")
        self.assertFalse(s.should_end())
        run(s.close())  # nothing to save, and no error

    def test_decide_asks_the_rules_engine_and_passes_its_answer_on(self):
        api = FakeAPI(start=START, decision={"action": "decline", "outcome": "declined", "rule": "r1"})
        s, to_openai, _ = session(api)
        run(s.begin(""))
        to_openai.clear()
        run(s.on_openai(tool_call("decide", {"category": "sales", "urgent": False})))
        self.assertEqual(api.decides, [{"category": "sales", "urgent": False,
                                        "claims_identity": False, "scam": ""}])
        output = json.loads(to_openai[0]["item"]["output"])
        self.assertEqual(to_openai[0]["item"]["call_id"], "tc1")
        self.assertIn("isn't interested", output["do"])
        self.assertIn("finish_call", output["then"])
        self.assertEqual(to_openai[1], {"type": "response.create"})
        self.assertFalse(s.finished)

    def test_finish_saves_the_call_once_and_then_hangs_up(self):
        api = FakeAPI(start=START)
        clock = Clock()
        s, to_openai, to_exotel = session(api, clock)
        run(s.begin(""))
        clock.t += 31
        run(s.on_openai(tool_call("finish_call", {
            "category": "family_friends", "gist": "Wants to meet at 7 pm", "caller_name": "Rahul",
            "message": "Wants to meet at 7 pm", "language": "en", "callback_number": "  ",
        })))
        self.assertEqual(len(api.finishes), 1)
        report = api.finishes[0]
        self.assertEqual(report["category"], "family_friends")
        self.assertEqual(report["gist"], "Wants to meet at 7 pm")
        self.assertEqual(report["duration_sec"], 31)
        self.assertNotIn("callback_number", report)
        self.assertFalse(s.should_end())  # the goodbye has not played yet

        # The goodbye finishes, Exotel is asked to say when it has played, and says so.
        run(s.on_openai({"type": "response.created"}))
        run(s.on_openai({"type": "response.output_audio.done"}))
        self.assertEqual(to_exotel[-1]["event"], "mark")
        run(s.on_exotel({"event": "mark"}))
        self.assertTrue(s.should_end())
        run(s.close())
        self.assertEqual(len(api.finishes), 1)  # not saved twice

    def test_words_said_before_finish_call_do_not_end_the_call(self):
        # "I'll note that" and finish_call come in one reply; the goodbye is the next one.
        clock = Clock()
        s, _, to_exotel = session(FakeAPI(start=START), clock)
        run(s.begin(""))
        run(s.on_openai({"type": "response.created"}))
        run(s.on_openai(tool_call("finish_call", {"category": "work", "gist": "Meeting moved"})))
        run(s.on_openai({"type": "response.output_audio.done"}))  # end of "I'll note that"
        self.assertNotIn("mark", [m["event"] for m in to_exotel])
        run(s.on_openai({"type": "response.created"}))  # the goodbye
        run(s.on_openai({"type": "response.output_audio.done"}))
        self.assertEqual(to_exotel[-1]["event"], "mark")

    def test_with_deepgram_the_call_waits_for_the_goodbye_audio(self):
        clock = Clock()
        to_openai, to_exotel, to_tts = [], [], []

        async def collect(lst, m):
            lst.append(m)

        s = CallSession(FakeAPI(start=START), lambda m: collect(to_openai, m), lambda m: collect(to_exotel, m),
                        "stream-1", model="m", voice="v", clock=clock, log=lambda *_: None,
                        send_tts=lambda m: collect(to_tts, m))
        run(s.begin(""))
        run(s.on_openai({"type": "response.created"}))
        run(s.on_openai({"type": "response.output_text.delta", "delta": "Noted. "}))
        run(s.on_openai({"type": "response.output_text.done", "text": "Noted."}))
        run(s.on_openai(tool_call("finish_call", {"category": "work", "gist": "Meeting moved"})))
        self.assertIn({"type": "Speak", "text": "Noted. "}, to_tts)
        self.assertEqual(to_tts[-1], {"type": "Flush"})
        run(s.on_openai({"type": "response.created"}))  # the goodbye
        run(s.on_openai({"type": "response.output_text.done", "text": "Goodbye."}))
        # Deepgram finishes "Noted." after the hang-up was decided: not the goodbye.
        run(s.on_tts_audio(b"\x01\x00" * 4000))
        run(s.on_tts_event({"type": "SpeechMetadata"}))
        self.assertNotIn("mark", [m["event"] for m in to_exotel])
        # Then the goodbye's audio, and only now is Exotel asked to confirm it played.
        run(s.on_tts_audio(b"\x01\x00" * 8000))
        run(s.on_tts_event({"type": "SpeechMetadata"}))
        self.assertEqual(to_exotel[-1]["event"], "mark")
        # The backstop timer was pushed past the end of the goodbye audio.
        self.assertGreaterEqual(s.hangup_at, s._playing_until)

    def test_a_goodbye_said_with_finish_call_ends_the_call_once_played(self):
        # The model says goodbye and calls finish_call in one reply; the reply
        # after it says nothing. The call must not wait for the backstop timer.
        clock = Clock()
        s, _, to_exotel = session(FakeAPI(start=START), clock)
        run(s.begin(""))
        run(s.on_openai({"type": "response.created"}))
        run(s.on_openai(tool_call("finish_call", {"category": "work", "gist": "Meeting moved"})))
        run(s.on_openai({"type": "response.output_audio.done"}))  # "...Goodbye." already said
        run(s.on_openai({"type": "response.done"}))
        self.assertNotIn("mark", [m["event"] for m in to_exotel])
        run(s.on_openai({"type": "response.created"}))  # the reply after finish_call: silent
        run(s.on_openai({"type": "response.done"}))
        self.assertEqual(to_exotel[-1]["event"], "mark")
        run(s.on_exotel({"event": "mark"}))
        self.assertTrue(s.should_end())

    def test_with_deepgram_the_goodbye_ends_even_without_its_finished_event(self):
        clock = Clock()
        to_exotel = []

        async def to_phone(m):
            to_exotel.append(m)

        async def nowhere(m):
            pass

        s = CallSession(FakeAPI(start=START), nowhere, to_phone, "stream-1", model="m", voice="v",
                        clock=clock, log=lambda *_: None, send_tts=nowhere)
        run(s.begin(""))
        run(s.on_openai(tool_call("finish_call", {"category": "work", "gist": "Meeting moved"})))
        run(s.on_openai({"type": "response.created"}))  # the goodbye
        run(s.on_openai({"type": "response.output_text.delta", "delta": "Goodbye."}))
        run(s.on_openai({"type": "response.output_text.done", "text": "Goodbye."}))
        run(s.on_tts_audio(b"\x01\x00" * 4000))
        run(s.tick())
        self.assertNotIn("mark", [m["event"] for m in to_exotel])  # audio still arriving
        clock.t += 1.5  # no SpeechMetadata, and no more audio
        run(s.tick())
        self.assertEqual(to_exotel[-1]["event"], "mark")

    def test_english_loanwords_in_a_hindi_reply_reach_the_voice_in_devanagari(self):
        # The Hindi voice spells "note" as "N O T E"; it must never see it in Latin.
        spoken = []

        async def nowhere(m):
            pass

        async def tts(m):
            if m["type"] == "Speak":
                spoken.append(m["text"])

        s = CallSession(FakeAPI(start=START), nowhere, nowhere, "stream-1", model="m", voice="v",
                        clock=Clock(), log=lambda *_: None, send_tts=tts)
        run(s.on_openai({"type": "response.created"}))
        for piece in ["कृपया अपना नाम बताइए, मैं उसे n", "ote कर लूँगी, Rohan ", "जी को OK?"]:
            run(s.on_openai({"type": "response.output_text.delta", "delta": piece}))
        run(s.on_openai({"type": "response.output_text.done", "text": ""}))
        said = "".join(spoken)
        self.assertEqual(said, "कृपया अपना नाम बताइए, मैं उसे नोट कर लूँगी, Rohan जी को ओके?")
        self.assertNotIn("n", [p[-1:] for p in spoken if p])  # no half word was ever sent

    def test_english_replies_are_left_as_written(self):
        self.assertEqual(for_hindi_voice("Rohan जी, call note OTP"), "Rohan जी, कॉल नोट ओटीपी")
        spoken = []

        async def nowhere(m):
            pass

        async def tts(m):
            if m["type"] == "Speak":
                spoken.append(m["text"])

        s = CallSession(FakeAPI(start=START), nowhere, nowhere, "stream-1", model="m", voice="v",
                        clock=Clock(), log=lambda *_: None, send_tts=tts)
        run(s.on_openai({"type": "response.created"}))
        run(s.on_openai({"type": "response.output_text.delta", "delta": "Please note the call time."}))
        run(s.on_openai({"type": "response.output_text.done", "text": ""}))
        self.assertEqual("".join(spoken), "Please note the call time.")

    def test_the_call_ends_even_if_exotel_never_confirms_the_goodbye(self):
        clock = Clock()
        s, _, _ = session(FakeAPI(start=START), clock)
        run(s.begin(""))
        run(s.on_openai(tool_call("finish_call", {"category": "sales", "gist": "A loan offer"})))
        clock.t += 7
        self.assertFalse(s.should_end())
        clock.t += 2
        self.assertTrue(s.should_end())

    def test_a_caller_who_hangs_up_early_is_still_logged(self):
        api = FakeAPI(start=START)
        s, _, _ = session(api)
        run(s.begin(""))
        run(s.on_exotel({"event": "stop"}))
        self.assertTrue(s.should_end())
        run(s.close())
        self.assertEqual(len(api.finishes), 1)
        self.assertEqual(api.finishes[0]["category"], "")
        self.assertNotIn("gist", api.finishes[0])

    def test_what_was_learnt_before_an_early_hangup_is_kept(self):
        api = FakeAPI(start=START, decision={"action": "end_as_scam"})
        s, _, _ = session(api)
        run(s.begin(""))
        run(s.on_openai(tool_call("decide", {"category": "institution", "scam": "likely"})))
        run(s.on_exotel({"event": "stop"}))
        run(s.close())
        self.assertEqual(api.finishes[0]["scam"], "likely")

    def test_a_blocked_number_gets_one_line_and_no_conversation(self):
        blocked = dict(START, decision={"action": "decline", "outcome": "declined", "rule": "order:block"})
        api = FakeAPI(start=blocked)
        s, to_openai, _ = session(api)
        run(s.begin(""))
        self.assertIn("isn't interested", to_openai[-1]["response"]["instructions"])
        self.assertEqual(len(api.finishes), 1)
        self.assertIsNotNone(s.hangup_at)

    def test_a_repeat_blocked_caller_gets_no_greeting_at_all(self):
        repeat = dict(START, decision={"action": "decline_silently", "outcome": "declined", "rule": "order:block"})
        api = FakeAPI(start=repeat)
        s, to_openai, _ = session(api)
        run(s.begin(""))
        self.assertEqual(to_openai, [])
        self.assertTrue(s.should_end())
        self.assertEqual(len(api.finishes), 1)

    def test_what_is_said_is_saved_as_the_transcript(self):
        api = FakeAPI(start=START)
        s, _, _ = session(api)
        run(s.begin(""))
        run(s.on_openai({"type": "response.output_audio_transcript.done", "transcript": " Hello. "}))
        run(s.on_openai({"type": "conversation.item.input_audio_transcription.completed",
                         "transcript": "This is Rahul"}))
        run(s.on_openai({"type": "response.output_audio_transcript.done", "transcript": "  "}))
        self.assertEqual(api.turns, [("agent", "Hello."), ("caller", "This is Rahul")])

    def test_audio_is_resampled_and_chunked_for_exotel(self):
        s, _, to_exotel = session(FakeAPI(start=START))
        run(s.begin(""))
        loud = array("h", [1000] * (CHUNK // 2 * 3 + 300)).tobytes()  # just over one chunk at 8 kHz
        run(s.on_openai({"type": "response.output_audio.delta", "delta": base64.b64encode(loud).decode()}))
        self.assertEqual(len(to_exotel), 1)
        self.assertEqual(len(base64.b64decode(to_exotel[0]["media"]["payload"])), CHUNK)
        self.assertEqual(to_exotel[0]["stream_sid"], "stream-1")
        run(s.on_openai({"type": "response.output_audio.done"}))
        tail = base64.b64decode(to_exotel[1]["media"]["payload"])
        self.assertEqual(len(tail) % 320, 0)

    def test_the_caller_interrupting_stops_the_agent_at_once(self):
        s, _, to_exotel = session(FakeAPI(start=START))
        run(s.begin(""))
        some = array("h", [5] * 300).tobytes()
        run(s.on_openai({"type": "response.output_audio.delta", "delta": base64.b64encode(some).decode()}))
        run(s.on_openai({"type": "input_audio_buffer.speech_started"}))
        self.assertEqual(to_exotel[-1], {"event": "clear", "stream_sid": "stream-1"})
        run(s.on_openai({"type": "response.output_audio.done"}))
        self.assertEqual(len(to_exotel), 1)  # the cut-off words are not sent afterwards

    def test_caller_audio_goes_to_the_model_at_24k(self):
        s, to_openai, _ = session(FakeAPI(start=START))
        run(s.begin(""))
        to_openai.clear()
        pcm = array("h", [1] * 160).tobytes()
        run(s.on_exotel({"event": "media", "media": {"payload": base64.b64encode(pcm).decode()}}))
        self.assertEqual(to_openai[0]["type"], "input_audio_buffer.append")
        self.assertEqual(len(base64.b64decode(to_openai[0]["audio"])), len(pcm) * 3)

    def test_the_backstop_limit_is_ten_minutes(self):
        clock = Clock()
        s, _, _ = session(FakeAPI(start=START), clock)
        run(s.begin(""))
        clock.t += 599
        self.assertFalse(s.should_end())
        clock.t += 2
        self.assertTrue(s.should_end())

    def test_a_silent_caller_is_asked_twice_then_told_goodbye(self):
        clock = Clock()
        api = FakeAPI(start=START)
        s, to_openai, _ = session(api, clock)

        def said():
            return [m["response"]["instructions"] for m in to_openai
                    if m["type"] == "response.create" and "response" in m]

        async def go():
            await s.begin("+919000000001")
            await s.on_openai({"type": "response.created"})
            await s.on_openai({"type": "response.done"})
            greeting = len(said())

            clock.t += 4
            await s.tick()
            self.assertEqual(len(said()), greeting, "asked before five seconds of quiet")

            for expected in (1, 2):
                clock.t += 2 if expected == 1 else 6
                await s.tick()
                self.assertEqual(len(said()), greeting + expected)
                self.assertIn("are you still there", said()[-1])
                await s.tick()  # still waiting for the model: no second ask
                self.assertEqual(len(said()), greeting + expected)
                await s.on_openai({"type": "response.created"})
                await s.on_openai({"type": "response.done"})
            self.assertIsNone(s.hangup_at)

            clock.t += 6
            await s.tick()
            self.assertIn("I'll end the call now", said()[-1])
            self.assertIsNotNone(s.hangup_at)
            self.assertEqual(api.finishes[0]["gist"], "The caller stopped responding.")
            await s.tick()
            self.assertEqual(len(said()), greeting + 3, "kept talking after goodbye")
        run(go())

    def test_a_caller_who_answers_is_not_hung_up_on(self):
        clock = Clock()
        s, to_openai, _ = session(FakeAPI(start=START), clock)

        def asks():
            return sum(1 for m in to_openai if m["type"] == "response.create"
                       and "are you still there" in m.get("response", {}).get("instructions", ""))

        async def go():
            await s.begin("+919000000001")
            await s.on_openai({"type": "response.done"})
            for _ in range(4):  # quiet, asked, then they speak: four times over
                clock.t += 6
                await s.tick()
                await s.on_openai({"type": "response.done"})
                await s.on_openai({"type": "input_audio_buffer.speech_started"})
                clock.t += 20  # talking for a long time is not silence
                await s.tick()
                await s.on_openai({"type": "input_audio_buffer.speech_stopped"})
            self.assertEqual(asks(), 4)
            self.assertIsNone(s.hangup_at)
        run(go())

    def test_the_agents_own_speech_is_not_counted_as_silence(self):
        clock = Clock()
        s, to_openai, _ = session(FakeAPI(start=START), clock)

        async def go():
            await s.begin("+919000000001")
            before = len(to_openai)
            # Eight seconds of speech are sent at once; it is still playing.
            audio = base64.b64encode(array("h", [0] * 24000 * 8).tobytes()).decode()
            await s.on_openai({"type": "response.output_audio.delta", "delta": audio})
            await s.on_openai({"type": "response.done"})
            clock.t += 7
            await s.tick()
            self.assertEqual(len(to_openai), before)
            clock.t += 7
            await s.tick()
            self.assertEqual(len(to_openai), before + 1)
        run(go())

    def test_a_malformed_tool_call_does_not_break_the_call(self):
        api = FakeAPI(start=START)
        s, to_openai, _ = session(api)
        run(s.begin(""))
        to_openai.clear()
        run(s.on_openai({"type": "response.function_call_arguments.done", "name": "decide",
                         "call_id": "x", "arguments": "{not json"}))
        run(s.on_openai(tool_call("press_key", {"key": "1"}, "y")))
        self.assertIn("error", json.loads(to_openai[2]["item"]["output"]))
        self.assertEqual(api.decides[0]["category"], "")


def pcm(*samples):
    return array("h", samples).tobytes()


def media(payload):
    return {"event": "media", "media": {"payload": base64.b64encode(payload).decode()}}


class RecorderTest(unittest.TestCase):
    def test_the_agent_is_placed_where_the_caller_has_reached(self):
        r = Recorder()
        r.heard(pcm(1, 1, 1, 1))
        r.said(pcm(10, 10))
        self.assertEqual(list(array("h", r.mixed())), [1, 1, 1, 1, 10, 10])

    def test_overlapping_speech_is_added_and_never_wraps(self):
        r = Recorder()
        r.said(pcm(30000, 5))
        r.heard(pcm(30000, 5))
        self.assertEqual(list(array("h", r.mixed())), [32767, 10])

    def test_an_interruption_drops_what_was_not_yet_played(self):
        r = Recorder()
        r.heard(pcm(0, 0))
        r.said(pcm(7, 7, 7, 7))
        r.interrupted()
        self.assertEqual(list(array("h", r.mixed())), [0, 0])

    def test_it_writes_an_8k_mono_wav_readable_only_by_its_owner(self):
        r = Recorder()
        r.heard(pcm(1, 2, 3))
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "sub" / "c.wav"
            r.save(path)
            with wave.open(str(path)) as f:
                self.assertEqual((f.getnchannels(), f.getsampwidth(), f.getframerate(), f.getnframes()),
                                 (1, 2, 8000, 3))
            self.assertEqual(path.stat().st_mode & 0o777, 0o600)


class RecordingAndPutThroughTest(unittest.TestCase):
    def test_a_finished_call_leaves_its_recording_and_says_so(self):
        api = FakeAPI(start=START)
        with tempfile.TemporaryDirectory() as d:
            s, _, _ = session(api, recordings_dir=d)

            async def go():
                await s.begin("+919000000001")
                await s.on_exotel(media(pcm(*([5] * 160))))
                await s.close()
            run(go())
            self.assertTrue((Path(d) / "call-1.wav").exists())
        self.assertEqual(api.recordings, ["call-1"])

    def test_nothing_is_written_when_the_call_was_not_saved(self):
        api = FakeAPI(start=None)
        with tempfile.TemporaryDirectory() as d:
            s, _, _ = session(api, recordings_dir=d)

            async def go():
                await s.begin("+919000000001")
                await s.on_exotel(media(pcm(1, 2)))
                await s.close()
            run(go())
            self.assertEqual(list(Path(d).iterdir()), [])
        self.assertEqual(api.recordings, [])

    def test_no_folder_means_no_recording(self):
        api = FakeAPI(start=START)
        s, _, _ = session(api)

        async def go():
            await s.begin("+919000000001")
            await s.on_exotel(media(pcm(1, 2)))
            await s.close()
        run(go())
        self.assertEqual(api.recordings, [])

    def test_a_user_who_keeps_no_audio_is_not_recorded(self):
        api = FakeAPI(start={**START, "record": False})
        with tempfile.TemporaryDirectory() as d:
            s, _, _ = session(api, recordings_dir=d)

            async def go():
                await s.begin("+919000000001")
                await s.on_exotel(media(pcm(1, 2)))
                await s.close()
            run(go())
            self.assertEqual(list(Path(d).iterdir()), [])
        self.assertEqual(api.recordings, [])

    def test_the_users_chosen_voice_and_the_time_reach_the_model(self):
        api = FakeAPI(start={**START, "voice": "man", "now": "Sunday 29 November 2026, 19:30",
                             "expected": ["You're expecting the plumber."]})
        s, to_openai, _ = session(api)
        run(s.begin("+919000000001"))
        first = to_openai[0]["session"]
        self.assertEqual(first["audio"]["output"]["voice"], "cedar")
        self.assertIn("Sunday 29 November 2026, 19:30", first["instructions"])
        self.assertIn("expecting the plumber", first["instructions"])
        self.assertIn("Never mention this to the caller", first["instructions"])

    def test_a_commitment_heard_on_the_call_is_passed_on(self):
        api = FakeAPI(start=START)
        s, _, _ = session(api)

        async def go():
            await s.begin("+919000000001")
            await s.on_openai(tool_call("finish_call", {
                "category": "work", "gist": "Wants the report", "follow_up": "Send Priya the report",
                "follow_up_at": "2026-11-30T10:00"}))
        run(go())
        self.assertEqual(api.finishes[0]["follow_up"], "Send Priya the report")
        self.assertEqual(api.finishes[0]["follow_up_at"], "2026-11-30T10:00")

    def test_a_put_through_says_one_line_and_ends_the_agents_part(self):
        api = FakeAPI(start=START, decision={"action": "attempt_put_through", "outcome": "put_through"})
        s, to_openai, _ = session(api)

        async def go():
            await s.begin("+919000000001")
            await s.on_openai(tool_call("decide", {"category": "delivery"}))
        run(go())
        out = json.loads([m for m in to_openai if m["type"] == "conversation.item.create"][-1]["item"]["output"])
        self.assertIn("connecting you to Rohan now", out["do"])
        self.assertIn("finish_call", out["then"])

    def test_a_call_that_came_back_unanswered_is_not_greeted_afresh(self):
        api = FakeAPI(start={**START, "bounced": True})
        s, to_openai, _ = session(api)
        run(s.begin("+919000000001"))
        opening = to_openai[-1]["response"]["instructions"]
        self.assertIn("couldn't pick up", opening)
        self.assertNotIn("recorded line", opening)


class GeneratedSecretsTest(unittest.TestCase):
    def test_reads_what_the_environment_lacks_and_nothing_else(self):
        import tempfile
        from call_logic import load_generated_secrets
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "secrets.env"
            path.write_text("# made by the server\nAPP_API_TOKEN=app\nAGENT_API_TOKEN=agent\n"
                            "HASH_PEPPER=pepper\nSTREAM_SECRET=stream\n")
            env = {"STREAM_SECRET": "from-dot-env", "AGENT_API_TOKEN": ""}
            self.assertEqual(load_generated_secrets(path, env), ["AGENT_API_TOKEN"])
            # Only the agent's own two; a value already supplied is kept.
            self.assertEqual(env, {"STREAM_SECRET": "from-dot-env", "AGENT_API_TOKEN": "agent"})
            self.assertEqual(load_generated_secrets(Path(d) / "missing.env", env), [])


class SaathiAPITest(unittest.TestCase):
    def test_an_unreachable_server_is_none_not_an_error(self):
        api = SaathiAPI("http://127.0.0.1:9", "token", timeout=0.3)
        self.assertIsNone(api.start_call("123"))

    def test_no_answer_means_do_not_connect_and_no_number(self):
        api = SaathiAPI("http://127.0.0.1:1", "token", timeout=0.2)
        self.assertFalse(api.should_connect("+919000000001"))
        self.assertEqual(api.dial_number("+919000000001"), "")

    def test_without_a_token_it_does_not_even_try(self):
        self.assertIsNone(SaathiAPI("http://127.0.0.1:3000", "").start_call("123"))


if __name__ == "__main__":
    unittest.main()
