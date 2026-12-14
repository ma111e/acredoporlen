# Acredoporlen (english below)
**Disponible sur [ma111e.github.io/acredoporlen](https://ma111e.github.io/acredoporlen/?lang=fr)**

[![Publier sur GitHub Pages](https://github.com/ma111e/acredoporlen/actions/workflows/pages.yml/badge.svg)](https://github.com/ma111e/acredoporlen/actions/workflows/pages.yml)
[![Licence MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE)

Acredoporlen permet d’explorer et de trouver des acronymes douteux en français et en anglais.

Il présente 3 outils :

- **Compose** : un mot par lettre du nom, tiré au hasard ou choisi dans un lexique filtré par classe et par fréquence. Il est possible de grouper des lettres en même mot; par exemple, `A CRE DO` peut donner `Assistant CREatif DOuteux`
- **Sonorités** : des acronymes qui sonne comme un mot donné; par exemple "PACS" pour "PAX". Il est  également possible d'indiquer des mots à intégrer obligatoirement dans l'acronyme final.
- **Abrège** : les acronymes d’un nom complet, comme PACS pour "PActe Civil de Solidarité".
- **Élisions** : En français, il est possible de prendre en compte les élisions ; par exemple DO autorise alors D'O..., LE inclus L'E... .

## Captures d’écran

### Compose

![Compose : ACREDOPORLEN, le segment DO choisi et les mots élidés de la section D’O dans le lexique](media/screenshots/composer.png)

### Sonorités

![Sonorités : les graphies de « bistro » et des phrases pour BISTRO](media/screenshots/sonorites.png)

### Abrège

![Abrège : PACS tiré de « pacte civil de solidarité », avec la liste des acronymes](media/screenshots/abreger.png)

## Régénérer les données

Les sources ne sont pas dans le dépôt ; les fichiers `.tsv` et le dossier `data/` sont ignorés par git.

| Fichier | Source | Commande |
|---|---|---|
| `site/words.js` | [Grammalecte 7.7](https://grammalecte.net/) (`lexique-grammalecte-fr-v7.7.txt`) et [Lexique 3.83](https://www.lexique.org/) (`Lexique383.tsv`) | `python -I tools/build_words.py lexique-grammalecte-fr-v7.7.txt Lexique383.tsv site/words.js` |
| `site/phon.js` | Lexique 3.83 | `python -I tools/build_phon.py Lexique383.tsv site/phon.js` |
| `site/words.en.js` | [Open English WordNet 2025](https://en-word.net/downloads) (`english-wordnet-2025.zip`, format WNDB) et [wordfreq 3.1.1](https://pypi.org/project/wordfreq/3.1.1/#files) (`.whl`, lu comme une archive) | `uv run --no-project --with msgpack python -I tools/build_words_en.py english-wordnet-2025.zip wordfreq-3.1.1-py3-none-any.whl site/words.en.js` |
| `site/phon.en.js` | [CMUdict](https://github.com/cmusphinx/cmudict) (`cmudict.dict`) | `python -I tools/build_phon_en.py cmudict.dict site/phon.en.js` |

## Licence

Le code est sous licence [MIT](LICENSE). Les données françaises sont sous CC BY-SA 4.0 et MPL 2.0, les données anglaises sous CC BY-SA 4.0 et BSD : voir [NOTICE.md](NOTICE.md). Les polices sont sous SIL Open Font License 1.1 (`site/fonts/OFL-*.txt`).

---

## English

Acredoporlen lets you explore and find questionable acronyms in French and English.

**Available on [ma111e.github.io/acredoporlen](https://ma111e.github.io/acredoporlen/?lang=en)**

It has 3 tools:

- **Compose**: one word per letter of the name, drawn at random or picked from a lexicon filtered by word type and frequency. You can group letters into one word: `A CRE DO` can give `Atmosphere CREdibly DOorknob`.
- **Sounds**: acronyms that sound like a given word; for example "PACS" for "PAX". You can also give words that the acronym must contain.
- **Shorten**: the acronyms of a full name, like SCUBA for "Self Contained Underwater Breathing Apparatus".
- **Elisions**: in French, elided words can count too: DO also allows D’O…, and LE allows L’E….

### Screenshots

#### Compose

![Compose: A CRE DO PO R LE N as "Atmosphere CREdibly DOorknob POlitely Relevant LExicon Notify"](media/screenshots/en/compose.png)

#### Sounds

![Sounds: spellings of "rocket" and phrases for ROCKET](media/screenshots/en/sounds.png)

#### Shorten

![Shorten: SCUBA from "self contained underwater breathing apparatus", with the list of acronyms](media/screenshots/en/shorten.png)

### Rebuilding the data

The sources aren’t in the repository; `.tsv` files and the `data/` folder are ignored by git.

| File | Source | Command |
|---|---|---|
| `site/words.js` | [Grammalecte 7.7](https://grammalecte.net/) (`lexique-grammalecte-fr-v7.7.txt`) and [Lexique 3.83](https://www.lexique.org/) (`Lexique383.tsv`) | `python -I tools/build_words.py lexique-grammalecte-fr-v7.7.txt Lexique383.tsv site/words.js` |
| `site/phon.js` | Lexique 3.83 | `python -I tools/build_phon.py Lexique383.tsv site/phon.js` |
| `site/words.en.js` | [Open English WordNet 2025](https://en-word.net/downloads) (`english-wordnet-2025.zip`, WNDB format) and [wordfreq 3.1.1](https://pypi.org/project/wordfreq/3.1.1/#files) (`.whl`, read as an archive) | `uv run --no-project --with msgpack python -I tools/build_words_en.py english-wordnet-2025.zip wordfreq-3.1.1-py3-none-any.whl site/words.en.js` |
| `site/phon.en.js` | [CMUdict](https://github.com/cmusphinx/cmudict) (`cmudict.dict`) | `python -I tools/build_phon_en.py cmudict.dict site/phon.en.js` |

### License

The code is under the [MIT](LICENSE) license. The French data is under CC BY-SA 4.0 and MPL 2.0, the English data under CC BY-SA 4.0 and BSD: see [NOTICE.md](NOTICE.md). The fonts are under the SIL Open Font License 1.1 (`site/fonts/OFL-*.txt`).
