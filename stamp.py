"""Ajoute ?v=<empreinte> aux fichiers du site cités par index.html et i18n.js.

GitHub Pages garde chaque fichier 10 minutes en cache sans pouvoir le changer :
l'empreinte garantit qu'une page nouvelle ne charge jamais un ancien script.
Les polices ne changent pas et restent sans empreinte (le preload doit
correspondre exactement à l'URL du CSS).
Usage : python -I stamp.py _site   (modifie le dossier sur place)
"""
import hashlib
import re
import sys
from pathlib import Path

# i18n.js cite les mots, les prononciations et app.js : il est marqué, puis son empreinte calculée, en dernier
STAMPED = ['style.css', 'theme.js', 'lang/fr.js', 'lang/en.js', 'words.js', 'words.en.js', 'phon.js', 'phon.en.js',
           'sound.js', 'sound.en.js', 'shorten.js', 'elide.js', 'app.js', 'i18n.js']
CITER = 'i18n.js'


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()[:10]


def stamp(text, versions):
    for name, v in versions.items():
        text = re.sub(r'''(["'])''' + re.escape(name) + r'''\1''', lambda m: f'{m[1]}{name}?v={v}{m[1]}', text)
    return text


def main(site):
    site = Path(site)
    versions = {}
    for name in STAMPED:
        if name == CITER:
            path = site / name
            path.write_text(stamp(path.read_text(encoding='utf-8'), versions), encoding='utf-8')
        versions[name] = digest(site / name)
    index = site / 'index.html'
    index.write_text(stamp(index.read_text(encoding='utf-8'), versions), encoding='utf-8')
    for name, v in versions.items():
        print(f'{name}?v={v}')


if __name__ == '__main__':
    main(sys.argv[1])
