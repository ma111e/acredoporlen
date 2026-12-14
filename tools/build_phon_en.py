"""Construit site/phon.en.js : la prononciation de chaque mot du CMU Pronouncing Dictionary (BSD 2 clauses).
Usage : python -I tools/build_phon_en.py cmudict.dict site/phon.en.js
"""
import json, re, sys

# ARPABET -> un caractère par son, la notation de site/sound.en.js
CODE = {
    'AA': 'A', 'AE': '{', 'AH': 'V', 'AO': 'O', 'AW': '0', 'AY': '1', 'EH': 'E', 'ER': '3', 'EY': 'e', 'IH': 'I',
    'IY': 'i', 'OW': 'o', 'OY': '5', 'UH': 'U', 'UW': 'u', 'B': 'b', 'CH': 'C', 'D': 'd', 'DH': 'D', 'F': 'f',
    'G': 'g', 'HH': 'h', 'JH': 'J', 'K': 'k', 'L': 'l', 'M': 'm', 'N': 'n', 'NG': 'N', 'P': 'p', 'R': 'r',
    'S': 's', 'SH': 'S', 'T': 't', 'TH': 'T', 'V': 'v', 'W': 'w', 'Y': 'j', 'Z': 'z', 'ZH': 'Z',
}


def code(sound):
    """AH sans accent est un schwa (about), AH accentué un u de « duck »."""
    return '@' if sound == 'AH0' else CODE[sound.rstrip('012')]


def pronunciations(lines):
    """Mot -> première prononciation ; les variantes « read(2) » et les commentaires sont écartés."""
    out = {}
    for line in lines:
        word, *sounds = line.split('#')[0].split()
        if not re.search(r'\(\d+\)$', word):
            out.setdefault(word, ''.join(map(code, sounds)))
    return out


if __name__ == '__main__':
    src, dst = sys.argv[1:3]
    with open(src, encoding='utf-8') as f:
        phon = pronunciations(l for l in f if l.strip())
    with open(dst, 'w', encoding='utf-8') as o:
        o.write('// Prononciations du CMU Pronouncing Dictionary. Copyright (C) 1993-2015 Carnegie Mellon University.\n'
                '// Licence BSD 2 clauses, texte complet dans LICENSES-en.txt. Notation : voir sound.en.js.\nwindow.PHON = '
                + json.dumps(dict(sorted(phon.items())), ensure_ascii=False, separators=(',', ':')) + ';\n')
    print(len(phon), 'mots')
