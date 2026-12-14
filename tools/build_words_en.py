"""Construit site/words.en.js : mots et classes d'Open English WordNet 2025 (CC BY 4.0),
fréquences de wordfreq 3.1.1 (CC BY-SA 4.0). Les archives sont lues sans être installées.
Usage : uv run --no-project --with msgpack python -I tools/build_words_en.py english-wordnet-2025.zip wordfreq-3.1.1-py3-none-any.whl site/words.en.js
"""
import gzip, json, re, sys, zipfile
from collections import Counter, defaultdict

FILES = {'NOM': 'noun', 'ADJ': 'adj', 'VER': 'verb', 'ADV': 'adv'}
ORDER = ['NOM', 'ADJ', 'VER', 'ADV', 'PRE', 'CON', 'PRO', 'ART', 'AUX', 'ONO']
OK_WORD = re.compile(r'^(?=..)[a-z]+(-[a-z]+)*$')

# Mots outils, absents de WordNet. Leur classe passe en premier ; l'application ne les tire jamais au hasard.
FUNCTION = {w: c for c, ws in {
    'ART': 'the a an this that these those every each either neither no some any both all another such what which whose',
    'PRO': 'i you he she it we they me him her us them my your his its our their mine yours hers ours theirs myself yourself '
           'himself herself itself ourselves yourselves themselves who whom whoever whatever whichever someone somebody something '
           'anyone anybody anything everyone everybody everything nobody nothing none one thou thee thy',
    'PRE': 'of in to for with on at from by about as into like through after over between out against during without before '
           'under around among off down up near above across behind beyond within upon onto toward towards beside besides below '
           'beneath along despite except inside outside past per since till until unlike via amid amongst throughout underneath versus',
    'CON': 'and or but nor so yet if because although though while whereas unless than whether when where why how whenever wherever once',
    'AUX': 'can could will would shall should may might must ought am is are was were be been being has have had having do does did doing',
    'ONO': 'oh ah hey wow ouch oops hello hi bye yes yeah okay ok hurray ugh phew',
}.items() for w in ws.split()}

# Noms propres qui sont aussi des mots rares (a john, a jersey) : la liste de fréquences ignore les majuscules
# et leur compte celles du nom propre. Fréquence divisée par mille.
NAMES = set('''abigail adam alexander allen andrew anna antonio arthur austin barry batman benjamin berlin bertha bob bobby
brad bradford cambridge carol charlotte china chile clarence craig cuba dick don donna dora douglas ernest florence
frank francis fred georgia gilbert glen gordon graham guinea hank harry hector henry hilary jack jacob james
japan jay jeff jenny jersey jerry jill jim jimmy joe joey john johnny jonathan jones jordan josh joseph joule juan judy kelvin ken
kent khan kirk klondike lee leo limerick louis luke madras marshall martin max maxwell melissa micky mike morris nancy
nelson nick norfolk oliver oscar oxford pascal patty paul peggy peter philip ralph randy ray regina rex robert 
roger russell sally sam santiago shanghai sheila simon smith sofia stanley stella terry timothy tom tommy
tony underwood vera vernon veronica victoria vienna wales warren watson webb wellington willy winchester windsor york
zaire zaman'''.split())
# Chiffres romains et mots composés : gardés même sans fréquence (0), donc rangés en dernier.
# wordfreq coupe les mots composés au trait d'union et ne donne que la fréquence de leurs parties.
ROMAN = re.compile(r'^m*(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$')


def senses(data):
    """Mot -> nombre de sens par classe, d'après les fichiers data.* (qui gardent les majuscules des noms propres).
    Liste exhaustive : les insultes et les mots obscènes sont gardés, comme en français."""
    out = defaultdict(Counter)
    for cat, lines in data.items():
        for line in lines:
            if not line.strip() or line.startswith(' '):
                continue
            f = line.split(' | ')[0].split()
            for w in f[4:4 + 2 * int(f[3], 16):2]:
                w = re.sub(r'\(\w+\)$', '', w)
                if OK_WORD.match(w):
                    out[w][cat] += 1
    return out


def records(found, freq):
    """[mot, classes, fréquence par million], du plus au moins fréquent."""
    recs = []
    for w in set(found) | set(FUNCTION):
        if w not in freq and not (w in found and ('-' in w or ROMAN.match(w))):
            continue
        cs = found.get(w, {})
        classes = sorted(cs, key=lambda c: (-cs[c], ORDER.index(c)))
        if w in FUNCTION:
            classes = [FUNCTION[w]] + [c for c in classes if c != FUNCTION[w]]
        f = freq.get(w, 0) / (1000 if w in NAMES else 1)
        recs.append([w, ' '.join(classes), round(f, 2) if f >= 0.1 else round(f, 3)])
    return sorted(recs, key=lambda r: (-r[2], r[0]))


def frequencies(packed):
    """Format cB de wordfreq : la liste de rang n contient les mots de fréquence 10^(-n/100)."""
    import msgpack
    _, *buckets = msgpack.unpackb(gzip.decompress(packed), raw=False)
    return {w: 10 ** (-n / 100) * 1e6 for n, ws in enumerate(buckets) for w in ws}


if __name__ == '__main__':
    wordnet, wordfreq, dst = sys.argv[1:4]
    with zipfile.ZipFile(wordnet) as z:
        data = {c: z.read(f'oewn2025/data.{n}').decode('utf-8').splitlines() for c, n in FILES.items()}
    with zipfile.ZipFile(wordfreq) as z:
        freq = frequencies(z.read('wordfreq/data/large_en.msgpack.gz'))
    recs = records(senses(data), freq)
    with open(dst, 'w', encoding='utf-8') as o:
        o.write('// Mots et classes d’Open English WordNet 2025 (en-word.net, CC BY 4.0), dérivé de Princeton WordNet ; '
                'fréquences de wordfreq 3.1.1 (Robyn Speer, CC BY-SA 4.0). Voir LICENSES-en.txt.\n'
                '// [mot, classes, fréquence par million]\nwindow.WORDS = [\n'
                + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in recs) + '\n];\n')
    print(len(recs), 'mots')
