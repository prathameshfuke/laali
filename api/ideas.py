"""GET /api/ideas?phase=luteal&until=7&d=2026-12-08 -> fresh ideas for the partner screen.

Groq writes them. It only ever gets the phase, days until the next period and
today's date: no names, logs or user ids. Needs GROQ_API_KEY; without it the app
shows its built-in ideas.
"""
import json
import os
import re
import urllib.request
from datetime import date, datetime, timezone
from http.server import BaseHTTPRequestHandler

MODEL = "openai/gpt-oss-20b"
KEYS = ("say", "skip", "treat", "plan", "note")
# One exact shape: with the CDN cache this caps Groq calls at a few hundred a day,
# however often this public URL is hit.
QUERY = re.compile(r"phase=(menstrual|follicular|ovulation|luteal)&until=([1-5]?\d|60)&d=(\d{4}-\d\d-\d\d)")


def parse(query):
    match = QUERY.fullmatch(query)
    if not match:
        raise ValueError("bad query")
    phase, until, day = match.groups()
    if abs((date.fromisoformat(day) - datetime.now(timezone.utc).date()).days) > 1:
        raise ValueError("d must be today")
    return phase, int(until), day


def ideas(phase, until, day, key):
    prompt = (
        f"Date {day}. Someone's partner is in the {phase} phase of their cycle, "
        f"about {until} days before their next period. Suggest how to be kind to them today. "
        "Reply with JSON only, with these string keys, each one short plain sentence: "
        "say (words to say, no quotation marks), skip (something to avoid saying or doing), "
        "treat (a small treat), plan (something to do together), "
        "note (what they may be feeling today). "
        "Call them 'they'. Never use em dashes. Be specific and vary it day to day. No medical advice, no sexual content."
    )
    request = urllib.request.Request(
        "https://api.groq.com/openai/v1/chat/completions",
        data=json.dumps({
            "model": MODEL,
            "messages": [{"role": "user", "content": prompt}],
            "response_format": {"type": "json_object"},
            "reasoning_effort": "low",
            "temperature": 1,
            "max_completion_tokens": 1000,
        }).encode(),
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json", "User-Agent": "laali/1.0"},
    )
    with urllib.request.urlopen(request, timeout=15) as response:
        out = json.loads(json.load(response)["choices"][0]["message"]["content"])
    if not all(isinstance(out.get(k), str) and 0 < len(out[k]) <= 240 for k in KEYS):
        raise ValueError("unexpected model reply")
    return {k: out[k] for k in KEYS}


class handler(BaseHTTPRequestHandler):
    def reply(self, status, data, cache="no-store"):
        out = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(out)))
        self.send_header("Cache-Control", cache)
        self.end_headers()
        self.wfile.write(out)

    def do_GET(self):
        try:
            args = parse(self.path.partition("?")[2])
        except ValueError as error:
            return self.reply(400, {"error": str(error)})
        key = os.environ.get("GROQ_API_KEY")
        if not key:
            return self.reply(503, {"error": "not configured"})
        try:
            self.reply(200, ideas(*args, key), "public, max-age=3600, s-maxage=86400")
        except Exception as error:  # network, quota or a bad reply: the app has its own ideas
            print("ideas failed:", type(error).__name__, error)
            self.reply(502, {"error": "unavailable"})
