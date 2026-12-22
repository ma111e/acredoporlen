# Serveur MCP

[English version below](#english)

Ce serveur MCP (Model Context Protocol) donne les outils d'Acredoporlen à un assistant comme Claude. L'assistant peut alors chercher des acronymes en français et en anglais, avec les mêmes dictionnaires que le site.

Le serveur tourne sur votre ordinateur, sans compte ni clé. Vos recherches n'en sortent pas, sauf vers l'assistant qui les demande.

## Installer

Il faut [Node.js](https://nodejs.org/) 20 ou plus récent, et git.

### Claude Code

```sh
claude mcp add --scope user acredoporlen -- npx -y --allow-git=root github:ma111e/acredoporlen
```

Lancez ensuite `/mcp` dans Claude Code. `acredoporlen` doit être connecté, avec 4 outils.

### Claude Desktop et les autres clients

1. Ouvrez le fichier de configuration du client. Dans Claude Desktop, c'est `claude_desktop_config.json` : ouvrez les paramètres, puis **Developer** et **Edit Config**.
2. Ajoutez le serveur :

   ```json
   {
     "mcpServers": {
       "acredoporlen": {
         "command": "npx",
         "args": ["-y", "--allow-git=root", "github:ma111e/acredoporlen"]
       }
     }
   }
   ```

3. Redémarrez le client. Les 4 outils apparaissent dans sa liste d'outils.

### Depuis une copie du dépôt

Avec `npx`, le serveur a besoin du réseau à chaque démarrage et prend la dernière version du dépôt. Pour l'utiliser hors ligne ou garder une version précise, installez-le depuis une copie :

```sh
git clone https://github.com/ma111e/acredoporlen.git
cd acredoporlen
npm ci
claude mcp add --scope user acredoporlen -- node "$PWD/mcp/server.mjs"
```

Dans un autre client, la commande est `node`, avec le chemin complet de `mcp/server.mjs` comme argument.

### Ajouter le skill

Le [skill](../skills/acredoporlen/SKILL.md) explique à l'assistant quel outil choisir, comment écrire une phrase sur un sujet et comment lire les résultats. Il est facultatif, et s'ajoute au serveur. Dans Claude Code :

```sh
mkdir -p ~/.claude/skills/acredoporlen
curl -fsSL -o ~/.claude/skills/acredoporlen/SKILL.md https://raw.githubusercontent.com/ma111e/acredoporlen/main/skills/acredoporlen/SKILL.md
```

Il est disponible dans la session suivante. Pour un autre client qui accepte les skills, copiez le dossier `skills/acredoporlen` dans son dossier de skills.

## Utiliser

Demandez ce que vous cherchez, en donnant la langue si elle n'est pas évidente :

- "Trouve un acronyme pour pacte civil de solidarité."
- "Trouve un acronyme qui se prononce comme bistro, avec une phrase sur la cuisine."
- "Écris une phrase pour les lettres A CRE DO, avec un adverbe pour CRE."

Les mots tirés au hasard donnent rarement une phrase sensée. Pour une phrase sur un sujet, l'assistant choisit les mots lui-même et les vérifie avec `compose`.

**Les dictionnaires contiennent des mots vulgaires et des insultes, qui peuvent être tirés au hasard.** Relisez une phrase avant de la publier.

## Outils

Aucun outil n'écrit de fichier ni ne modifie la collection du site. `language` est obligatoire partout : `fr` ou `en`.

### `compose`

Associe un mot à chaque lettre ou groupe de lettres.

| Paramètre | Par défaut | Effet |
|---|---|---|
| `letters` | obligatoire | Lettres de l'acronyme. `NASA` donne un mot par lettre, `A CRE DO` un mot par groupe. 12 groupes au maximum. |
| `groups` | aucun | Choix pour certains groupes, voir ci-dessous. Les autres mots sont tirés au hasard. |
| `frequency_from`, `frequency_to` | `very_common`, `common` | [Fréquence](#fréquence) des mots tirés |
| `count` | 5 | Nombre de phrases, de 1 à 20. Si tous les mots sont donnés, il n'y en a qu'une. |

Chaque élément de `groups` contient :

| Champ | Effet |
|---|---|
| `position` | Numéro du groupe, à partir de 1. Obligatoire. |
| `word` | Mot à utiliser, même absent du dictionnaire. Il doit commencer par les lettres du groupe. Les mots élidés sont acceptés : `d'outils` pour `DO`. |
| `type` | Classe du mot à tirer : `noun`, `adjective`, `verb` ou `adverb` |
| `link` | Liaison avant le mot, comme `de` ou `pour la`. `de`, `le` et `la` s'élident devant une voyelle ou un h. |
| `comma` | `true` ajoute une virgule avant le mot |

Le résultat contient aussi l'adresse qui ouvre les lettres sur le site. Elle ne contient pas les mots.

### `find_words`

Liste les mots du dictionnaire, avec leur classe et leur fréquence par million de mots.

| Paramètre | Par défaut | Effet |
|---|---|---|
| `starts_with` | obligatoire | Premières lettres, sans accents |
| `type` | toutes | `noun`, `adjective`, `verb`, `adverb`, ou `function` pour les mots outils |
| `contains` | aucun | Garde les mots qui contiennent ces lettres |
| `elided` | `false` | Liste les mots élidés à la place : `d’outil` pour `DO`. En français seulement, pour D ou L suivi d'une voyelle ou d'un h. Les h aspirés ne sont pas écartés. |
| `frequency_from`, `frequency_to` | `very_common`, `rarest` | [Fréquence](#fréquence) des mots |
| `sort` | `frequency` | `frequency`, `alphabetical` ou `random` |
| `limit` | 40 | Nombre de mots, 200 au maximum |
| `offset` | 0 | Nombre de mots à passer, pour lire la suite |

### `sounds_like`

Trouve des acronymes de 12 lettres au maximum qui se prononcent comme un mot, avec un exemple de phrase pour chacun.

| Paramètre | Par défaut | Effet |
|---|---|---|
| `word` | obligatoire | Le mot, ou quelques mots |
| `must_contain` | aucun | Mots que la phrase doit contenir, 6 au maximum |
| `at_start` | `false` | Place le premier mot de `must_contain` au début |
| `first_letter` | toutes | Garde les acronymes qui commencent par cette lettre |
| `limit` | 20 | Nombre d'acronymes, 100 au maximum |

La prononciation anglaise est américaine.

### `shorten`

Trouve les acronymes d'un nom complet de 2 à 12 mots, sans compter les mots de liaison comme "de". Une majuscule à un mot de liaison le fait compter.

| Paramètre | Par défaut | Effet |
|---|---|---|
| `name` | obligatoire | Le nom complet |
| `kind` | `all` | `real` pour les mots du dictionnaire, `invented` pour les noms inventés et pour les initiales qui ne sont pas un mot existant, comme SNCF |
| `contains` | aucun | Garde les acronymes qui contiennent ces lettres. Un acronyme entier est trouvé même s'il est imprononçable. |
| `extra_before`, `extra_after` | `true` | Accepte une lettre qui ne vient pas du nom, avant ou après l'acronyme. Elle est en minuscule : `PACSe`. |
| `limit` | 20 | Nombre d'acronymes de chaque sorte, 200 au maximum |

### Fréquence

La fréquence est un rang parmi les mots de même classe qui commencent par les mêmes lettres. Si un groupe n'a pas assez de mots dans la fréquence choisie, ses 20 mots les plus rares sont utilisés.

| Valeur | Rang du mot |
|---|---|
| `very_common` | 1 à 40 |
| `common` | 41 à 150 |
| `uncommon` | 151 à 400 |
| `rare` | 401 à 1 000 |
| `very_rare` | 1 001 à 3 000 |
| `rarest` | Après 3 000 |

## En cas de problème

### `npm error code EALLOWGIT`

npm 12 refuse les paquets qui viennent de git. Ajoutez `--allow-git=root` après `npx -y`, comme dans les commandes ci-dessus.

### Le serveur ne se connecte pas

Lancez la commande du serveur dans un terminal, par exemple :

```sh
npx -y --allow-git=root github:ma111e/acredoporlen
```

Si elle attend sans afficher d'erreur, le serveur fonctionne : arrêtez-la avec Ctrl+C et redémarrez le client. Sinon, l'erreur s'affiche. Vérifiez la version de Node.js avec `node --version`.

### Une recherche ne trouve rien

La réponse dit pourquoi et quoi changer. Les limites sont les mêmes que sur le site : voir les [messages du guide](../guide/fr.md#messages).

## Désinstaller

Dans Claude Code :

```sh
claude mcp remove --scope user acredoporlen
```

Si vous avez ajouté le skill, supprimez son dossier :

```sh
rm -r ~/.claude/skills/acredoporlen
```

Dans un autre client, retirez `acredoporlen` du fichier de configuration.

## Licence

Le code est sous licence [MIT](../LICENSE). Les dictionnaires ont leurs propres licences : voir [NOTICE.md](../NOTICE.md).

---

## English

This MCP (Model Context Protocol) server gives the Acredoporlen tools to an assistant such as Claude. The assistant can then search for acronyms in French and English, with the same dictionaries as the website.

The server runs on your computer, without an account or a key. Your searches don't leave it, except to the assistant that asks for them.

### Install

You need [Node.js](https://nodejs.org/) 20 or later, and git.

#### Claude Code

```sh
claude mcp add --scope user acredoporlen -- npx -y --allow-git=root github:ma111e/acredoporlen
```

Then run `/mcp` in Claude Code. `acredoporlen` must be connected, with 4 tools.

#### Claude Desktop and other clients

1. Open the client's configuration file. In Claude Desktop, it is `claude_desktop_config.json`: open the settings, then **Developer** and **Edit Config**.
2. Add the server:

   ```json
   {
     "mcpServers": {
       "acredoporlen": {
         "command": "npx",
         "args": ["-y", "--allow-git=root", "github:ma111e/acredoporlen"]
       }
     }
   }
   ```

3. Restart the client. The 4 tools appear in its list of tools.

#### From a copy of the repository

With `npx`, the server needs the network each time it starts, and uses the latest version of the repository. To use it offline or keep a given version, install it from a copy:

```sh
git clone https://github.com/ma111e/acredoporlen.git
cd acredoporlen
npm ci
claude mcp add --scope user acredoporlen -- node "$PWD/mcp/server.mjs"
```

In another client, the command is `node`, with the full path of `mcp/server.mjs` as its argument.

#### Add the skill

The [skill](../skills/acredoporlen/SKILL.md) tells the assistant which tool to choose, how to write a phrase about a subject and how to read the results. It is optional, and you need the server too. In Claude Code:

```sh
mkdir -p ~/.claude/skills/acredoporlen
curl -fsSL -o ~/.claude/skills/acredoporlen/SKILL.md https://raw.githubusercontent.com/ma111e/acredoporlen/main/skills/acredoporlen/SKILL.md
```

It is available in the next session. For another client that supports skills, copy the `skills/acredoporlen` folder to its skills folder.

### Use

Ask for what you want, and give the language if it isn't obvious:

- "Find an acronym for self contained underwater breathing apparatus."
- "Find an acronym that sounds like rocket, with a phrase about the cloud."
- "Write a phrase for the letters A CRE DO, with an adverb for CRE."

Words drawn at random rarely make a phrase that means something. For a phrase about a subject, the assistant chooses the words itself and checks them with `compose`.

**The dictionaries contain vulgar words and slurs, which can be drawn at random.** Read a phrase before you publish it.

### Tools

No tool writes a file or changes the website's collection. `language` is required everywhere: `fr` or `en`.

#### `compose`

Matches a word to each letter or group of letters.

| Parameter | Default | Effect |
|---|---|---|
| `letters` | required | Letters of the acronym. `NASA` gives one word per letter, `A CRE DO` one word per group. 12 groups at most. |
| `groups` | none | Choices for some of the groups, see below. The other words are drawn at random. |
| `frequency_from`, `frequency_to` | `very_common`, `common` | [Frequency](#frequency) of the words drawn |
| `count` | 5 | Number of phrases, from 1 to 20. If every word is given, there is only one. |

Each item of `groups` contains:

| Field | Effect |
|---|---|
| `position` | Number of the group, starting from 1. Required. |
| `word` | Word to use, even if it isn't in the dictionary. It must start with the letters of the group. In French, elided words are accepted: `d'outils` for `DO`. |
| `type` | Type of word to draw: `noun`, `adjective`, `verb` or `adverb` |
| `link` | Linking words before the word, such as `of` or `for the`. `a` becomes `an` before a vowel sound. |
| `comma` | `true` adds a comma before the word |

The result also contains the address that opens the letters on the website. It doesn't contain the words.

#### `find_words`

Lists the words of the dictionary, with their type and their frequency per million words.

| Parameter | Default | Effect |
|---|---|---|
| `starts_with` | required | First letters, without accents |
| `type` | all | `noun`, `adjective`, `verb`, `adverb`, or `function` for function words |
| `contains` | none | Keeps the words that contain these letters |
| `elided` | `false` | Lists elided words instead: `d’outil` for `DO`. French only, for D or L followed by a vowel or an h. Words with an aspirated h aren't left out. |
| `frequency_from`, `frequency_to` | `very_common`, `rarest` | [Frequency](#frequency) of the words |
| `sort` | `frequency` | `frequency`, `alphabetical` or `random` |
| `limit` | 40 | Number of words, 200 at most |
| `offset` | 0 | Number of words to skip, to read the next ones |

#### `sounds_like`

Finds acronyms of up to 12 letters that sound like a word, with an example phrase for each.

| Parameter | Default | Effect |
|---|---|---|
| `word` | required | The word, or a few words |
| `must_contain` | none | Words that the phrase must contain, 6 at most |
| `at_start` | `false` | Puts the first word of `must_contain` at the start |
| `first_letter` | all | Keeps the acronyms that start with this letter |
| `limit` | 20 | Number of acronyms, 100 at most |

The English pronunciation is American.

#### `shorten`

Finds the acronyms of a full name of 2 to 12 words, not counting linking words such as "of". Capitalize a linking word to make it count.

| Parameter | Default | Effect |
|---|---|---|
| `name` | required | The full name |
| `kind` | `all` | `real` for words from the dictionary, `invented` for made-up names and for initials that aren't a real word, such as SQL |
| `contains` | none | Keeps the acronyms that contain these letters. A full acronym is found even if it can't be pronounced. |
| `extra_before`, `extra_after` | `true` | Allows a letter that doesn't come from the name, before or after the acronym. It is in lowercase: `PACSe`. |
| `limit` | 20 | Number of acronyms of each kind, 200 at most |

#### Frequency

The frequency is a rank among the words of the same type that start with the same letters. If a group doesn't have enough words for the frequency you set, its 20 rarest words are used.

| Value | Rank of the word |
|---|---|
| `very_common` | 1 to 40 |
| `common` | 41 to 150 |
| `uncommon` | 151 to 400 |
| `rare` | 401 to 1,000 |
| `very_rare` | 1,001 to 3,000 |
| `rarest` | After 3,000 |

### Troubleshooting

#### `npm error code EALLOWGIT`

npm 12 refuses packages that come from git. Add `--allow-git=root` after `npx -y`, as in the commands above.

#### The server doesn't connect

Run the server's command in a terminal, such as:

```sh
npx -y --allow-git=root github:ma111e/acredoporlen
```

If it waits without printing an error, the server works: stop it with Ctrl+C and restart the client. Otherwise, the error is printed. Check the version of Node.js with `node --version`.

#### A search finds nothing

The answer says why and what to change. The limits are the same as on the website: see the [messages in the guide](../guide/en.md#messages).

### Uninstall

In Claude Code:

```sh
claude mcp remove --scope user acredoporlen
```

If you added the skill, delete its folder:

```sh
rm -r ~/.claude/skills/acredoporlen
```

In another client, remove `acredoporlen` from the configuration file.

### License

The code is under the [MIT](../LICENSE) license. The dictionaries have their own licenses: see [NOTICE.md](../NOTICE.md).
