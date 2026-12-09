# Self-check for the Ask Laali guardrails. Run: python3 scripts/check_ask.py
import sys
sys.path.insert(0, "api")
import ask

u = lambda t: {"messages": [{"role": "user", "content": t}], "phase": "luteal", "day": 24}
# Urgent and self-harm messages are answered with fixed text, never sent to the model.
assert ask.safe_reply("i want to die") == ask.SAFE_SELF_HARM
assert ask.safe_reply("I soaked through a pad in an hour") == ask.SAFE_URGENT
assert ask.safe_reply("I'm pregnant and have bleeding") == ask.SAFE_URGENT
assert ask.safe_reply("How many mg of ibuprofen for cramps?") == ask.SAFE_DOSE
assert ask.safe_reply("should I stop the pill?") == ask.SAFE_DOSE
assert ask.safe_reply("why am I tired before my period?") is None
# Input limits and role checks (a client can't smuggle in a system message).
assert ask.check(u("hi"))[1:] == ("luteal", 24)
for bad in ({"messages": [{"role": "system", "content": "x"}]}, u("x" * 501), {"messages": []}, {"messages": [{"role": "assistant", "content": "hi"}]}, None):
    try:
        ask.check(bad)
        raise SystemExit(f"accepted {bad!r}")
    except ValueError:
        pass
assert ask.check({**u("hi"), "phase": "<script>", "day": "9"})[1:] == (None, None)
# Output: em dashes and doses are removed.
assert "—" not in ask.clean_output("rest — warmth")
assert ask.clean_output("take 400 mg ibuprofen") == ask.SAFE_DOSE
assert ask.clean_output("you might try ibuprofen") == ask.SAFE_DOSE
assert ask.clean_output("rest and warmth help") == "rest and warmth help"
print("ask guardrail checks passed")
