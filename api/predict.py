"""POST /api/predict {"lengths": [28, 30, ...], "prior": 28} -> {"cycleLength": 29.1}

Serves cycle_model.json: the boosted trees from scripts/train_cycle_model.py,
exported by scripts/export_trees.py. Standard library only.
Receives cycle lengths only: no names, dates or user ids, and nothing is stored.
"""
import json
import os
from http.server import BaseHTTPRequestHandler
from statistics import median

MODEL_PATH = os.path.join(os.path.dirname(__file__), "cycle_model.json")
_model = None


def features(lengths, prior):
    """Same features as scripts/train_cycle_model.py (outliers already removed by the app)."""
    h = lengths[-12:]
    n = len(h)
    w = [0.8 ** i for i in range(n - 1, -1, -1)]
    mean = sum(a * b for a, b in zip(w, h)) / sum(w)
    sd = (sum(a * (b - mean) ** 2 for a, b in zip(w, h)) / sum(w) * n / (n - 1)) ** 0.5 if n >= 2 else 3.5
    base = (n * mean + 2 * prior) / (n + 2)
    last3 = h[-3:]
    return base, [mean - base, h[-1] - base, median(h) - base, sum(last3) / len(last3) - base, sd, n / 12, prior - base]


def run(model, x):
    """Leaf = [value]; split = [feature, threshold, left, right]."""
    total = model["baseline"]
    for tree in model["trees"]:
        node = tree[0]
        while len(node) == 4:
            node = tree[node[2] if x[node[0]] <= node[1] else node[3]]
        total += node[0]
    return total


def valid(value):
    return type(value) in (int, float) and 18 <= value <= 50


def predict(body):
    global _model
    lengths, prior = body["lengths"], body["prior"]
    if not (isinstance(lengths, list) and 1 <= len(lengths) <= 24 and all(map(valid, lengths)) and valid(prior)):
        raise ValueError("lengths and prior must be between 18 and 50")
    if _model is None:
        with open(MODEL_PATH) as f:
            _model = json.load(f)
    base, x = features(lengths, prior)
    return base + run(_model, x)


class handler(BaseHTTPRequestHandler):
    def reply(self, status, data):
        out = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(out)))
        self.end_headers()
        self.wfile.write(out)

    def do_POST(self):
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 2000:
                raise ValueError("bad request size")
            self.reply(200, {"cycleLength": predict(json.loads(self.rfile.read(size)))})
        except (ValueError, KeyError, TypeError) as error:
            self.reply(400, {"error": str(error)})
        except FileNotFoundError:
            self.reply(503, {"error": "model not installed"})
