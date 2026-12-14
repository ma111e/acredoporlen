"""Construit site/words.js à partir du lexique Grammalecte 7.7 (MPL 2.0),
avec les fréquences de Lexique 3.83 (CC BY-SA 4.0) quand Lexique connaît le mot.
Usage : python -I tools/build_words.py lexique-grammalecte.txt Lexique383.tsv sortie.js
"""
import csv, json, re, sys
from collections import defaultdict

gram_path, lex_path, out_path = sys.argv[1:4]
key = lambda w: w.replace('œ', 'oe').replace('æ', 'ae')
OK_WORD = re.compile(r"^[a-zàâäçéèêëîïôöùûüÿœæ]+(-[a-zàâäçéèêëîïôöùûüÿœæ]+)*$")

# ---- Lexique : fréquences par lemme et par classe, noms féminins ----
lex_cat = defaultdict(dict)      # lemme -> {classe: fréquence}
lex_form = {}                    # forme féminine nominale -> fréquence
with open(lex_path, encoding='utf-8', newline='') as f:
    for r in csv.DictReader(f, delimiter='\t'):
        lem, o, cg = r['lemme'].strip().lower(), r['ortho'].strip().lower(), r['cgram'].split(':')[0]
        fl = (float(r['freqlemfilms2'] or 0) + float(r['freqlemlivres'] or 0)) / 2
        if cg == 'NOM' and r['genre'] == 'f' and o not in (lem, lem + 's', lem + 'x'):
            if r['nombre'] != 'p':
                ff = (float(r['freqfilms2'] or 0) + float(r['freqlivres'] or 0)) / 2
                lex_form[key(o)] = max(lex_form.get(key(o), 0), ff)
            continue
        lex_cat[key(lem)][cg] = max(lex_cat[key(lem)].get(cg, 0), fl)

# ---- Grammalecte ----
MG = [('prep', 'PRE'), ('det', 'ART'), ('pro', 'PRO'), ('cj', 'CON')]
cats = defaultdict(set)
freq = defaultdict(float)                    # mot -> fréquence par million (somme des formes)
gender = {}                                  # nom -> m / f
fem_adj = defaultdict(lambda: defaultdict(float))
noun_form = defaultdict(float)               # forme nominale -> fréquence
noun_sg = {}                                 # forme au singulier -> (lemme, genre)
nomadj_fem = {}                              # féminins « nom adj » -> (lemme, genre)
ppas_m = defaultdict(set)
etym = defaultdict(set)
verb_inf = defaultdict(float)
ppas_f = defaultdict(dict)
noun_pl = defaultdict(lambda: defaultdict(float))   # (lemme, genre) -> {pluriel: fréquence}
noun_inv = set()                                     # noms invariables (prix, après-midi)
adj_pl = defaultdict(lambda: defaultdict(lambda: defaultdict(float)))  # lemme -> m|f -> {pluriel: fréquence}

with open(gram_path, encoding='utf-8') as f:
    rows = [c for c in (l.rstrip('\n').split('\t') for l in f) if len(c) >= 19 and c[0].isdigit()]
# Une graphie partagée par plusieurs mots (privée : nom et participe) a une fréquence mal répartie :
# on garde la plus petite des parts, ce qui ne touche que les mots absents de Lexique.
form_min = {}
for c in rows:
    form_min[c[2]] = min(form_min.get(c[2], 1e9), float(c[18] or 0))
if True:
    for c in rows:
        o, lem, tags, sub = c[2], c[3], c[4].split(), c[10]
        notes = set(c[7].split())
        # symboles et abréviations écartés ; les mots abrégés (photo, vélo) gardés s'ils sont dans Lexique
        if {'symb', 'abty'} & notes or ('abr' in notes and key(o) not in lex_cat):
            continue
        if sub.split('/')[0] not in ('*', 'M', 'C'):
            continue
        # mots d'une lettre : seulement les mots outils et interjections (à, y, ô)
        if not OK_WORD.match(o) or not OK_WORD.match(lem) or (len(lem) < 2 and not {'mg', 'interj'} & set(c[4].split())):
            continue
        if {'npr', 'prn', 'patr', 'ponc', 'sign', 'err', 'pfx'} & set(tags):
            continue
        etym[o].update(c[9].split())
        fq = (form_min[o] if c[16] not in ('', '0') else float(c[18] or 0)) * 1e4   # « Fréquence » est en % : par million
        g = 'f' if 'fem' in tags else 'm' if 'mas' in tags else ''
        if tags[0].startswith('v') and tags[0][1:2].isdigit():
            cats[lem].add('VER'); freq[lem] += fq
            if 'infi' in tags:
                verb_inf[lem] += fq
            # participe passé employé comme adjectif (endormi, ému) : gardé si Lexique le classe adjectif
            if 'ppas' in tags and 'adj' in tags and ('sg' in tags or 'inv' in tags):
                if g == 'm':
                    ppas_m[lem].add(o)
                elif g == 'f':
                    ppas_f[lem][o] = fq
            if 'ppas' in tags and 'adj' in tags and 'pl' in tags and g:
                adj_pl['ppas:' + lem][g][o] += fq + 1e-9
            continue
        if any('adv' in t for t in tags):
            cats[o].add('ADV'); freq[o] += fq
        if 'nom' in tags:
            noun_form[o] += fq
            if 'pl' in tags:
                noun_pl[(lem, g)][o] += fq + 1e-9
            if 'inv' in tags:
                noun_inv.add(o)
            if 'pl' not in tags or (o == lem and 'sg' not in tags):
                if g == 'f' and o != lem and 'adj' in tags:
                    nomadj_fem[o] = (lem, g)
                else:
                    noun_sg[o] = (lem, g)
        if 'adj' in tags or 'nb' in tags:
            freq[lem] += fq
            if 'adj' in tags or o == lem:
                cats[lem].add('ADJ')
            if g == 'f' and 'sg' in tags and o != lem:
                fem_adj[lem][o] += fq
            if 'pl' in tags or 'inv' in tags:
                for gg in ([g] if g else ['m', 'f']):
                    adj_pl[lem][gg][o] += fq + 1e-9
        if 'mg' in tags or 'interj' in tags:
            for p, cg in MG:
                if any(p in t for t in tags):
                    cats[o].add(cg)
            if 'interj' in tags:
                cats[o].add('ONO')
            freq[o] += fq

# Un féminin « nom adj » (mutuelle, nouvelle…) n'est gardé comme nom que si Lexique l'emploie comme nom.
for o, lg in nomadj_fem.items():
    if key(o) in lex_form or 'NOM' in lex_cat.get(key(o), {}):
        noun_sg.setdefault(o, lg)
FEM_SUFFIX = ('rice', 'euse', 'esse', 'ière', 'ère', 'enne', 'ette', 'onne', 'ine', 'ante', 'ente')
for o, (lem, g) in noun_sg.items():
    # féminin dérivé (passée, reçue) absent de Lexique : gardé seulement avec un suffixe nominal (testatrice)
    if g == 'f' and o != lem and key(o) not in lex_form and 'NOM' not in lex_cat.get(key(o), {}) and not o.endswith(FEM_SUFFIX):
        continue
    cats[o].add('NOM')
    # fréquence du nom : sa forme au singulier et son pluriel régulier (le lemme de Grammalecte
    # regroupe parfois des mots distincts : exalitre a pour lemme litre)
    pl = noun_form.get(o + 's', 0) or noun_form.get(o + 'x', 0) if not o.endswith(('s', 'x', 'z')) else 0
    freq[o] = max(freq[o], noun_form[o] + pl)
    if g and o not in gender:
        gender[o] = g

for lem, forms in ppas_m.items():
    for o in forms:
        la = lex_cat.get(key(o), {})
        if 'ADJ' not in la or 'ADJ' in cats[o]:
            continue
        cats[o].add('ADJ')
        fs = ppas_f[lem]
        fe = o + 'e' if o + 'e' in fs else (max(fs, key=fs.get) if len(fs) == 1 else '')
        if fe and fe != o:
            fem_adj[o][fe] += 1

# Mots de Lexique absents de Grammalecte (ténèbres, papi, restau…) : repris s'ils sont noms, adjectifs, verbes ou adverbes.
have = {key(w) for w in cats}
for lem, lc in lex_cat.items():
    if lem in have or ',' in lem or len(lem) < 3 or not OK_WORD.match(lem):
        continue
    if lem[-1] in 'sx' and lem[:-1] in have:
        continue
    main = {c: v for c, v in lc.items() if c in ('NOM', 'ADJ', 'VER', 'ADV') and v >= 1}
    if main:
        cats[lem] = set(main)

def reg(w):
    """Pluriel régulier, le même que dans la page : s ajouté, sauf après s, x ou z."""
    return w if w.endswith(('s', 'x', 'z')) else w + 's'

def best(sg, cands):
    """Le pluriel le plus fréquent parmi ceux qui commencent comme le singulier (travaux, yeux)."""
    def pre(a):
        n = 0
        while n < min(len(a), len(sg)) and a[n] == sg[n]:
            n += 1
        return n
    if not cands:
        return ''
    near = {a: v for a, v in cands.items() if pre(a) >= len(sg) - 3}   # écarte exalitres pour litre
    return max(near, key=near.get) if near else max(cands, key=lambda a: (pre(a), cands[a]))

def plurals(w, fe):
    """(pluriel, pluriel féminin) à écrire, vides quand la règle régulière suffit."""
    pl = fpl = ''
    if w in noun_sg:
        pl = w if w in noun_inv else best(w, noun_pl.get(noun_sg[w], {}))
    src = adj_pl.get(w) or adj_pl.get('ppas:' + w)
    if src:
        pl = pl or best(w, src.get('m', {}))
        if fe:
            fpl = best(fe, src.get('f', {}))
    pl = '' if not pl or pl == reg(w) else pl
    fpl = '' if not fpl or not fe or fpl == reg(fe) else fpl
    return pl, fpl

ORDER = ['NOM', 'ADJ', 'VER', 'ADV', 'PRE', 'CON', 'PRO', 'ART', 'ONO']
recs = []
for w, cs in cats.items():
    lc = lex_cat.get(key(w), {})
    lf = max(max(lc.values(), default=0), lex_form.get(key(w), 0))
    if lf > 0:
        f = lf
    else:
        # mot connu seulement de Grammalecte : écarter locutions latines, anglicismes non nominaux, bribes
        if len(w) <= 3 or ('lat' in etym[w] and not cs & {'NOM', 'ADJ', 'VER'}) or ('angl' in etym[w] and 'NOM' not in cs):
            continue
        # corpus surtout livresque : fréquence ramenée au quart pour rester sous les mots courants de Lexique
        f = (verb_inf[w] if cs == {'VER'} else freq[w]) / 4
    # ordre des classes : l'emploi le plus fréquent d'après Lexique, sinon l'ordre par défaut
    c = sorted(cs, key=lambda x: (-lc.get(x, 0), ORDER.index(x)))
    if not lc and cs >= {'NOM', 'ADJ'} and w not in noun_sg:
        c.remove('ADJ'); c.insert(0, 'ADJ')
    r = [w, ' '.join(c), round(f, 2) if f >= 0.1 else round(f, 3), gender.get(w, ''), '', '', '']
    if fem_adj.get(w):
        fe = max(fem_adj[w], key=fem_adj[w].get)
        if fe != w:
            r[4] = fe
    r[5], r[6] = plurals(w, r[4])
    while r[-1] == '':
        r.pop()
    recs.append(r)
recs.sort(key=lambda r: (-r[2], r[0]))

with open(out_path, 'w', encoding='utf-8') as o:
    o.write('// Mots du lexique Grammalecte 7.7 (grammalecte.net, MPL 2.0), fréquences de Lexique 3.83 '
            '(lexique.org, CC BY-SA 4.0) quand le mot y figure, sinon de Grammalecte.\n'
            '// [mot, classes, fréquence par million, genre, féminin, pluriel, pluriel féminin] ; pluriels vides = règle régulière\nwindow.WORDS = [\n'
            + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in recs) + '\n];\n')
print(len(recs), 'mots')

