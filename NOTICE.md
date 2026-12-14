# Données et polices tierces

Le code d’Acredoporlen est sous licence MIT (voir [LICENSE](LICENSE)). Les fichiers ci-dessous ne le sont pas.

## `site/words.js`

Liste de mots tirée du **lexique Grammalecte 7.7** (Olivier R., <https://grammalecte.net/>), sous licence [Mozilla Public License 2.0](https://www.mozilla.org/MPL/2.0/), avec les fréquences de **Lexique 3.83** quand le mot y figure.

Ce fichier est un travail dérivé de ces deux sources. Il est distribué sous **CC BY-SA 4.0**, et les parties issues de Grammalecte restent soumises à la MPL 2.0. Le script qui le produit est `tools/build_words.py`.

## `site/phon.js`

Prononciations tirées de **Lexique 3.83** : New, B., Pallier, C., Brysbaert, M. et Ferrand, L. (2004), *Lexique 2 : A New French Lexical Database*, Behavior Research Methods, 36(3), 516‑524. <https://www.lexique.org/>, sous licence [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.fr).

Ce fichier est un travail dérivé distribué sous **CC BY-SA 4.0**. Le script qui le produit est `tools/build_phon.py` : il garde, pour chaque graphie, la prononciation la plus fréquente.

## `site/words.en.js`

Mots et classes d’**Open English WordNet 2025** (<https://en-word.net/>, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.fr)), dérivé de **Princeton WordNet** (licence WordNet), avec les fréquences de **wordfreq 3.1.1** (Robyn Speer, <https://github.com/rspeer/wordfreq>, données sous CC BY-SA 4.0).

wordfreq combine notamment les listes **SUBTLEX** de Marc Brysbaert et al., librement disponibles, [OpenSubtitles](http://www.opensubtitles.org/), [Wikipédia](https://www.wikipedia.org/), [Google Books Ngrams](http://books.google.com/ngrams), le corpus Internet de Leeds et [ParaCrawl](https://paracrawl.eu/).

Ce fichier est un travail dérivé distribué sous **CC BY-SA 4.0**. Le script qui le produit est `tools/build_words_en.py` : il écarte les noms propres et les mots absents de wordfreq, sauf les mots composés et les chiffres romains.

## `site/phon.en.js`

Prononciations du **CMU Pronouncing Dictionary** (Carnegie Mellon University, <https://github.com/cmusphinx/cmudict>), sous licence BSD à 2 clauses. Le script qui le produit est `tools/build_phon_en.py` : il garde la première prononciation de chaque mot.

Les licences de CMUdict et de WordNet sont reproduites dans [site/LICENSES-en.txt](site/LICENSES-en.txt), publié avec les données.

## Polices (`site/fonts/`)

| Police | Auteur | Licence |
|---|---|---|
| Geist | The Geist Project Authors (Vercel) | SIL OFL 1.1, `OFL-geist.txt` |
| Barlow Condensed | The Barlow Project Authors | SIL OFL 1.1, `OFL-barlowcondensed.txt` |
| IBM Plex Mono | IBM Corp., nom réservé « Plex » | SIL OFL 1.1, `OFL-ibmplexmono.txt` |

Fichiers woff2 issus de Google Fonts, sous-ensembles latin, latin-ext et vietnamese.
