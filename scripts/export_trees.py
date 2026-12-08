"""Run in the training notebook after fitting `final`: writes api/cycle_model.json.

scikit-learn + scipy are too big for a Vercel function (261 MB > 225 MB),
so the endpoint walks the exported trees with the standard library instead.
"""
import json


def export(model, path):
    trees = [
        [[round(float(n['value']), 6)] if n['is_leaf'] else
         [int(n['feature_idx']), float(n['num_threshold']), int(n['left']), int(n['right'])]
         for n in predictors[0].nodes]
        for predictors in model._predictors
    ]
    with open(path, 'w') as f:
        json.dump({'baseline': float(model._baseline_prediction.ravel()[0]), 'trees': trees}, f, separators=(',', ':'))


if 'final' in globals():
    export(final, '/kaggle/working/cycle_model.json')  # noqa: F821
