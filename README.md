# Acredoporlen

[![Publier sur GitHub Pages](https://github.com/ma111e/acredoporlen/actions/workflows/pages.yml/badge.svg)](https://github.com/ma111e/acredoporlen/actions/workflows/pages.yml)
[![Licence MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE)

[English version below](#english)

Acredoporlen est un site qui aide à trouver des acronymes douteux, en français et en anglais. Il est disponible sur [ma111e.github.io/acredoporlen](https://ma111e.github.io/acredoporlen/?lang=fr).

Il contient trois outils : Compose, Sonorités et Abrège. Les acronymes que vous sauvegardez restent dans votre navigateur, avec une collection par langue.

Le [guide](guide/fr.md) explique chaque réglage, les raccourcis clavier et les messages.

## Compose

Compose associe un mot à chaque lettre d'un nom. Les mots sont tirés au hasard, ou choisis dans un lexique filtré par classe et par fréquence.

Séparez les lettres par des espaces pour les grouper : `A CRE DO` peut donner "Assistant CRÉatif DOuteux". Un nom peut avoir 12 groupes au maximum.

En français, le lexique propose aussi des mots élidés pour les groupes qui commencent par D ou L : "D'Outils" pour `DO`, "L'Ennui" pour `LE`.

![Compose : ACREDOPORLEN, le segment DO choisi et les mots élidés de la section D'O dans le lexique](media/screenshots/composer.png)

## Sonorités

Sonorités trouve des acronymes de 12 lettres au maximum qui se prononcent comme un mot donné, par exemple BISTRAU pour "bistro". Vous pouvez indiquer jusqu'à 6 mots que l'acronyme doit contenir.

![Sonorités : les graphies de "bistro" et des phrases pour BISTRO](media/screenshots/sonorites.png)

## Abrège

Abrège trouve les acronymes d'un nom complet, par exemple PACS pour "pacte civil de solidarité". Le nom doit avoir de 2 à 12 mots, sans compter les mots de liaison comme "de". Mettez une majuscule à un mot de liaison pour le prendre en compte.

![Abrège : PACS tiré de "pacte civil de solidarité", avec la liste des acronymes](media/screenshots/abreger.png)

## Utiliser avec un assistant

Un serveur MCP donne les outils d'Acredoporlen à un assistant comme Claude. Dans Claude Code :

```sh
claude mcp add --scope user acredoporlen -- npx -y --allow-git=root github:ma111e/acredoporlen
```

Pour les autres clients et la liste des outils, voir [mcp/README.md](mcp/README.md).

## Lancer le site en local

Il faut Python 3. Depuis la racine du dépôt :

```sh
python3 serve.py
```

Ouvrez ensuite <http://127.0.0.1:8765>. Pour utiliser un autre port, ajoutez-le à la commande : `python3 serve.py 9000`.

Les dictionnaires sont déjà dans `site/`. Pour les régénérer, voir [tools/README.md](tools/README.md).

## Licence

Le code est sous licence [MIT](LICENSE). Les données françaises sont sous CC BY-SA 4.0 et MPL 2.0, les données anglaises sous CC BY-SA 4.0 et BSD : voir [NOTICE.md](NOTICE.md). Les polices sont sous SIL Open Font License 1.1 (`site/fonts/OFL-*.txt`).

---

## English

Acredoporlen is a website that helps you find questionable acronyms, in French and English. It is available at [ma111e.github.io/acredoporlen](https://ma111e.github.io/acredoporlen/?lang=en).

It has three tools: Compose, Sounds and Shorten. The acronyms you save stay in your browser, with one collection per language.

The [guide](guide/en.md) explains each setting, the keyboard shortcuts and the messages.

### Compose

Compose matches a word to each letter of a name. The words are drawn at random, or picked from a lexicon filtered by word type and frequency.

Separate the letters with spaces to group them: `A CRE DO` can give "Atmosphere CREdibly DOorknob". A name can have up to 12 groups.

In French, the lexicon also offers elided words for groups that start with D or L: "D'Outils" for `DO`, "L'Ennui" for `LE`.

![Compose: A CRE DO PO R LE N as "Atmosphere CREdibly DOorknob POlitely Relevant LExicon Notify"](media/screenshots/en/compose.png)

### Sounds

Sounds finds acronyms of up to 12 letters that sound like a given word, such as PACS for "pax". You can enter up to 6 words that the acronym must contain.

![Sounds: spellings of "rocket" and phrases for ROCKET](media/screenshots/en/sounds.png)

### Shorten

Shorten finds the acronyms of a full name, such as SCUBA for "self contained underwater breathing apparatus". The name must have 2 to 12 words, not counting linking words such as "of". Capitalize a linking word to make it count.

![Shorten: SCUBA from "self contained underwater breathing apparatus", with the list of acronyms](media/screenshots/en/shorten.png)

### Use with an assistant

An MCP server gives the Acredoporlen tools to an assistant such as Claude. In Claude Code:

```sh
claude mcp add --scope user acredoporlen -- npx -y --allow-git=root github:ma111e/acredoporlen
```

For other clients and the list of tools, see [mcp/README.md](mcp/README.md#english).

### Run the site locally

You need Python 3. From the repository root:

```sh
python3 serve.py
```

Then open <http://127.0.0.1:8765>. To use another port, add it to the command: `python3 serve.py 9000`.

The dictionaries are already in `site/`. To rebuild them, see [tools/README.md](tools/README.md#english).

### License

The code is under the [MIT](LICENSE) license. The French data is under CC BY-SA 4.0 and MPL 2.0, the English data under CC BY-SA 4.0 and BSD: see [NOTICE.md](NOTICE.md). The fonts are under the SIL Open Font License 1.1 (`site/fonts/OFL-*.txt`).
