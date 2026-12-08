"""Train Laali's cycle-length model (run on Kaggle).

Data: kaggle.com/datasets/nikitabisht/menstrual-cycle-data (Marquette University NFP study).
The model is a ridge regression that corrects the app's statistical estimate using
only what the app has on the device: past cycle lengths and the user's own estimate.
"""
import glob, json
import numpy as np
import pandas as pd
from sklearn.linear_model import RidgeCV
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.neural_network import MLPRegressor
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import GroupKFold

DECAY, PRIOR_STRENGTH, DEFAULT_SD, PRIOR = 0.8, 2, 3.5, 28  # same as CycleEngine.ts

def outliers(ls):
    p = [l for l in ls if 18 <= l <= 50]
    if len(p) < 3: return p
    m = np.median(p); mad = np.median([abs(l - m) for l in p])
    return [l for l in p if abs(l - m) <= max(7, 3 * 1.4826 * mad)]

def features(history):
    h = np.array(outliers(history)[-12:], float); n = len(h)
    w = DECAY ** np.arange(n - 1, -1, -1)
    mean = (w * h).sum() / w.sum()
    sd = np.sqrt((w * (h - mean) ** 2).sum() / w.sum() * n / (n - 1)) if n >= 2 else DEFAULT_SD
    base = (n * mean + PRIOR_STRENGTH * PRIOR) / (n + PRIOR_STRENGTH)
    x = [mean - base, h[-1] - base, np.median(h) - base, h[max(0, n - 3):].mean() - base, sd, n / 12, PRIOR - base]
    return base, x, h

path = glob.glob('/kaggle/input/**/*.csv', recursive=True)[0]
df = pd.read_csv(path)
df['LengthofCycle'] = pd.to_numeric(df['LengthofCycle'], errors='coerce')
df = df.dropna(subset=['LengthofCycle']).sort_values(['ClientID', 'CycleNumber'])

X, y, base, groups, mean_b, last_b = [], [], [], [], [], []
for client, g in df.groupby('ClientID'):
    ls = g['LengthofCycle'].tolist()
    for t in range(1, len(ls)):
        if not outliers(ls[:t]): continue
        b, x, h = features(ls[:t])
        X.append(x); y.append(ls[t]); base.append(b); groups.append(client)
        mean_b.append(h.mean()); last_b.append(h[-1])
X, y, base, groups = np.array(X), np.array(y), np.array(base), np.array(groups)
print('women', df.ClientID.nunique(), 'cycles', len(df), 'predictions to score', len(y))

def make(name):
    if name == 'ridge': return make_pipeline(StandardScaler(), RidgeCV(alphas=np.logspace(-1, 3, 30)))
    if name == 'boosted trees': return HistGradientBoostingRegressor(loss='absolute_error', max_depth=3, learning_rate=0.03, max_iter=200)
    return make_pipeline(StandardScaler(), MLPRegressor((8,), alpha=1.0, max_iter=3000, random_state=0))

preds = {'always 28': np.full(len(y), 28.0), 'last cycle': np.array(last_b), 'plain average': np.array(mean_b), 'current app model': base}
for name in ['ridge', 'boosted trees', 'small neural net']:
    p = np.zeros(len(y))
    for tr, te in GroupKFold(10).split(X, y, groups):  # test women are never seen in training
        keep = tr[(y[tr] >= 18) & (y[tr] <= 50)]
        p[te] = base[te] + make(name).fit(X[keep], (y - base)[keep]).predict(X[te])
    preds[name] = p

print(f"{'model':20s} {'MAE days':>9s} {'within 2d':>10s}")
for name, p in preds.items():
    err = np.abs(np.round(p) - y)
    print(f'{name:20s} {err.mean():9.3f} {(err <= 2).mean():10.1%}')

# Is the gain real? Bootstrap over women, not cycles.
ids = np.unique(groups); rng = np.random.default_rng(0)
diff = np.abs(np.round(preds['current app model']) - y) - np.abs(np.round(preds['ridge']) - y)
per = [diff[groups == i] for i in ids]
boot = [np.concatenate([per[j] for j in rng.integers(0, len(ids), len(ids))]).mean() for _ in range(2000)]
print('ridge improvement over current, days: %.3f  95%% CI [%.3f, %.3f]' % (diff.mean(), *np.percentile(boot, [2.5, 97.5])))

keep = (y >= 18) & (y <= 50)
m = make('ridge').fit(X[keep], (y - base)[keep])
sc, r = m.named_steps['standardscaler'], m.named_steps['ridgecv']
w = r.coef_ / sc.scale_
print('MODEL', json.dumps({'intercept': round(float(r.intercept_ - (w * sc.mean_).sum()), 5), 'weights': [round(float(v), 5) for v in w]}))
