"""Combine local runs in a readable, filterable CSV without binary assets."""
from pathlib import Path
import csv,json,statistics
out=Path('local-assets/m259')
def read(name):
    return json.loads((out/(name+'.json')).read_text())
with (out/'M259-Dados.csv').open('w',encoding='utf-8-sig',newline='') as f:
    fields='run mode spot zoom source sun proxy diag sync submit tri calls trees tex heap ms p95 fps low distance updates'.split()
    w=csv.DictWriter(f,fields,delimiter=';')
    w.writeheader()
    for run in ['vegetation-warm','architecture-first','architecture']:
        data=read(run)
        assert not data['errors']
        for row in data['rows']:
            w.writerow(dict(run=run,**row))
a=read('vegetation-warm')['rows']
for k in ['full','lod','lol','ph','gravy','crow','zen']:
    orig=[v for v in a if v['mode']==k and not v['diag'] and v['source']==80]
    r=orig[4]
    assert len(orig)==6
    print(k,' '.join(str(round(v['sync'],2)) for v in orig),*[round(r[x],2) for x in ('fps','low','ms','p95','tri','calls','updates')])
for probe in read('paired'):
    print(probe['spot'],*[round(statistics.median(v),2) for v in probe['costs'].values()])
