# Chart of I(t) and sums of positive / negative ΔI_c from index_snapshot.
# Usage: python plot-index.py [db] [out.png]   (needs matplotlib)
import json, sqlite3, sys
from datetime import datetime
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import matplotlib.dates as mdates

db = sys.argv[1] if len(sys.argv) > 1 else '../news.db'
out = sys.argv[2] if len(sys.argv) > 2 else '../index-deltas.png'

ts, idx, pos, neg = [], [], [], []
for t, v, c in sqlite3.connect(db).execute('SELECT ts, value, contributions FROM index_snapshot WHERE department IS NULL ORDER BY ts'):
    d = [x['delta'] for x in json.loads(c)]
    ts.append(datetime.fromisoformat(t.replace('Z', '+00:00')))
    idx.append(v)
    pos.append(sum(x for x in d if x > 0))
    neg.append(sum(x for x in d if x < 0))

GREEN, RED, BLUE, INK, MUTED, GRID = '#2e9e5b', '#d64545', '#2f6fd6', '#1f2328', '#656d76', '#e6e8eb'
fig, ax = plt.subplots(figsize=(12, 5.5), dpi=150)
ax.axhline(0, color=MUTED, lw=1)
ax.plot(ts, pos, color=GREEN, lw=2, label='Σ положительных ΔI')
ax.plot(ts, neg, color=RED, lw=2, label='Σ отрицательных ΔI')
ax.plot(ts, idx, color=BLUE, lw=2.5, label='Индекс I(t)')
# direct labels at line ends
for y, txt in [(pos[-1], f'+{pos[-1]:.2f}'), (neg[-1], f'{neg[-1]:.2f}'), (idx[-1], f'I = {idx[-1]:.2f}')]:
    ax.annotate(txt, (ts[-1], y), xytext=(6, 0), textcoords='offset points', va='center', fontsize=9, color=INK)

ax.set_title('Индекс и вклады кластеров (ΔI), почасово', loc='left', fontsize=13, color=INK)
ax.set_ylabel('пункты индекса', color=MUTED)
ax.xaxis.set_major_locator(mdates.DayLocator())
ax.xaxis.set_major_formatter(mdates.DateFormatter('%d.%m'))
ax.grid(axis='y', color=GRID, lw=0.8)
ax.tick_params(colors=MUTED)
for s in ('top', 'right'): ax.spines[s].set_visible(False)
for s in ('left', 'bottom'): ax.spines[s].set_color(GRID)
ax.legend(loc='lower left', frameon=False, fontsize=9)
fig.text(0.01, 0.01, 'ΔI_c = I − 5·tanh((S − contrib_c)/K); учтены |ΔI| ≥ 0.05. Из-за tanh Σ ΔI ≠ I. Показатели (золото, курс) не загружены.',
         fontsize=8, color=MUTED)
fig.tight_layout(rect=(0, 0.03, 0.97, 1))
fig.savefig(out)
print(out)
