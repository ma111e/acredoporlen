# Régénérer les données

[English version below](#english)

Ces scripts génèrent les dictionnaires de `site/` à partir de sources publiques. Relancez-les seulement pour changer de version d'une source.

1. Téléchargez les sources à la racine du dépôt. Elles ne sont pas dans le dépôt : git ignore les fichiers `.tsv` et le dossier `data/`, mais pas les autres. Ne les ajoutez pas à un commit.

   | Source | Fichier |
   |---|---|
   | [Grammalecte 7.7](https://grammalecte.net/) | `lexique-grammalecte-fr-v7.7.txt` |
   | [Lexique 3.83](https://www.lexique.org/) | `Lexique383.tsv` |
   | [Open English WordNet 2025](https://en-word.net/downloads), format WNDB | `english-wordnet-2025.zip` |
   | [wordfreq 3.1.1](https://pypi.org/project/wordfreq/3.1.1/#files) | `wordfreq-3.1.1-py3-none-any.whl` |
   | [CMUdict](https://github.com/cmusphinx/cmudict) | `cmudict.dict` |

2. Lancez les scripts depuis la racine du dépôt, avec Python 3. `build_words_en.py` a aussi besoin de `msgpack`, que [uv](https://docs.astral.sh/uv/) fournit. Il lit les deux archives sans les installer.

   ```sh
   python -I tools/build_words.py lexique-grammalecte-fr-v7.7.txt Lexique383.tsv site/words.js
   python -I tools/build_phon.py Lexique383.tsv site/phon.js
   uv run --no-project --with msgpack python -I tools/build_words_en.py english-wordnet-2025.zip wordfreq-3.1.1-py3-none-any.whl site/words.en.js
   python -I tools/build_phon_en.py cmudict.dict site/phon.en.js
   ```

3. Vérifiez que chaque script affiche le nombre d'entrées écrites, par exemple `76193 mots`.

| Script | Fichier produit | Contenu |
|---|---|---|
| `build_words.py` | `site/words.js` | Mots français, classes, genres, féminins, pluriels irréguliers et fréquences |
| `build_phon.py` | `site/phon.js` | La prononciation la plus fréquente de chaque graphie |
| `build_words_en.py` | `site/words.en.js` | Mots anglais, classes et fréquences, sans les noms propres |
| `build_phon_en.py` | `site/phon.en.js` | La première prononciation de chaque mot |

Les licences des sources sont dans [NOTICE.md](../NOTICE.md).

---

## English

These scripts build the dictionaries in `site/` from public sources. Run them again only to move to a new version of a source.

1. Download the sources to the repository root. They aren't in the repository: git ignores `.tsv` files and the `data/` folder, but not the others. Don't add them to a commit.

   | Source | File |
   |---|---|
   | [Grammalecte 7.7](https://grammalecte.net/) | `lexique-grammalecte-fr-v7.7.txt` |
   | [Lexique 3.83](https://www.lexique.org/) | `Lexique383.tsv` |
   | [Open English WordNet 2025](https://en-word.net/downloads), WNDB format | `english-wordnet-2025.zip` |
   | [wordfreq 3.1.1](https://pypi.org/project/wordfreq/3.1.1/#files) | `wordfreq-3.1.1-py3-none-any.whl` |
   | [CMUdict](https://github.com/cmusphinx/cmudict) | `cmudict.dict` |

2. Run the scripts from the repository root, with Python 3. `build_words_en.py` also needs `msgpack`, which [uv](https://docs.astral.sh/uv/) provides. It reads the two archives without installing them.

   ```sh
   python -I tools/build_words.py lexique-grammalecte-fr-v7.7.txt Lexique383.tsv site/words.js
   python -I tools/build_phon.py Lexique383.tsv site/phon.js
   uv run --no-project --with msgpack python -I tools/build_words_en.py english-wordnet-2025.zip wordfreq-3.1.1-py3-none-any.whl site/words.en.js
   python -I tools/build_phon_en.py cmudict.dict site/phon.en.js
   ```

3. Check that each script prints the number of entries it wrote, such as `76193 mots`.

| Script | File it builds | Contents |
|---|---|---|
| `build_words.py` | `site/words.js` | French words, word types, genders, feminine forms, irregular plurals and frequencies |
| `build_phon.py` | `site/phon.js` | The most frequent pronunciation of each spelling |
| `build_words_en.py` | `site/words.en.js` | English words, word types and frequencies, without proper nouns |
| `build_phon_en.py` | `site/phon.en.js` | The first pronunciation of each word |

The licenses of the sources are in [NOTICE.md](../NOTICE.md).
