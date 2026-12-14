"""Construit site/phon.js : la prononciation de chaque graphie de Lexique 3.83 (CC BY-SA 4.0).
Usage : python -I tools/build_phon.py Lexique383.tsv site/phon.js
"""
import csv, json, sys
from collections import defaultdict


def num(v):
    try:
        return float(v or 0)
    except ValueError:
        return 0.0


def best_phon(rows):
    """Graphie en minuscules -> prononciation la plus fréquente (fréquences des films et des livres sommées)."""
    score = defaultdict(lambda: defaultdict(float))
    for r in rows:
        o = r['ortho'].strip().lower()
        if not o or ' ' in o or not r['phon']:
            continue
        score[o][r['phon']] += num(r['freqfilms2']) + num(r['freqlivres'])
    return {o: max(ph, key=ph.get) for o, ph in score.items()}


if __name__ == '__main__':
    src, out = sys.argv[1:3]
    with open(src, encoding='utf-8', newline='') as f:
        phon = best_phon(csv.DictReader(f, delimiter='\t', quoting=csv.QUOTE_NONE))
    with open(out, 'w', encoding='utf-8') as o:
        o.write('// Prononciations de Lexique 3.83 (lexique.org, CC BY-SA 4.0), notation de Lexique.\n'
                '// graphie -> prononciation la plus fréquente\nwindow.PHON = '
                + json.dumps(dict(sorted(phon.items())), ensure_ascii=False, separators=(',', ':')) + ';\n')
    print(len(phon), 'graphies')
