# Outils de build

Ces scripts génèrent les données de `site/` à partir de dictionnaires publics. Le site ne les exécute jamais : relancez-les seulement pour changer de version de source. Lancez-les depuis la racine du dépôt, avec Python 3.

| Script | Produit | À partir de |
|---|---|---|
| `build_words.py` | `site/words.js` : mots français, classes, genres, féminins, pluriels irréguliers et fréquences | Grammalecte 7.7 et Lexique 3.83 |
| `build_phon.py` | `site/phon.js` : la prononciation la plus fréquente de chaque graphie | Lexique 3.83 |
| `build_words_en.py` | `site/words.en.js` : mots anglais, classes et fréquences, sans les noms propres | Open English WordNet 2025 et wordfreq 3.1.1 |
| `build_phon_en.py` | `site/phon.en.js` : la première prononciation de chaque mot | CMUdict |

```sh
python -I tools/build_words.py lexique-grammalecte-fr-v7.7.txt Lexique383.tsv site/words.js
python -I tools/build_phon.py Lexique383.tsv site/phon.js
uv run --no-project --with msgpack python -I tools/build_words_en.py english-wordnet-2025.zip wordfreq-3.1.1-py3-none-any.whl site/words.en.js
python -I tools/build_phon_en.py cmudict.dict site/phon.en.js
```

Chaque script affiche le nombre de mots ou de graphies écrits. `build_words_en.py` lit les archives sans les installer et n’a besoin que de `msgpack`, fourni par [uv](https://docs.astral.sh/uv/). Les liens de téléchargement des sources sont dans le [README](../README.md), et leurs licences dans [NOTICE.md](../NOTICE.md).

---

## English

These scripts build the data in `site/` from public dictionaries. The site never runs them: run them again only to move to a new version of a source. Run them from the repository root, with Python 3.

| Script | Builds | From |
|---|---|---|
| `build_words.py` | `site/words.js`: French words, word types, genders, feminine forms, irregular plurals and frequencies | Grammalecte 7.7 and Lexique 3.83 |
| `build_phon.py` | `site/phon.js`: the most frequent pronunciation of each spelling | Lexique 3.83 |
| `build_words_en.py` | `site/words.en.js`: English words, word types and frequencies, without proper nouns | Open English WordNet 2025 and wordfreq 3.1.1 |
| `build_phon_en.py` | `site/phon.en.js`: the first pronunciation of each word | CMUdict |

The commands are the same as above. Each script prints how many words or spellings it wrote. `build_words_en.py` reads the archives without installing them and only needs `msgpack`, which [uv](https://docs.astral.sh/uv/) provides. The [README](../README.md) links to each source's download page, and [NOTICE.md](../NOTICE.md) gives their licenses.
