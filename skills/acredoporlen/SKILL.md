---
name: acredoporlen
description: Use when finding, inventing or checking an acronym, a backronym or a project name in French or English, when a phrase has to spell a given word, when an acronym has to sound like a word, or when calling the Acredoporlen MCP tools (shorten, sounds_like, compose, find_words).
---

# Acredoporlen

The Acredoporlen tools know how words are spelled and pronounced, not what they mean. You choose the words that fit the subject, and the tools find or check the letters.

If the four tools are missing, tell the user that the server isn't connected and link to the [install steps](https://github.com/ma111e/acredoporlen/blob/main/mcp/README.md#english).

## Where to start

| The user has | Do this |
|---|---|
| A full name, and wants its acronym | `shorten` |
| A subject, but no name yet | Write 5 or more full names yourself, then call `shorten` with `kind: "real"` on each |
| A fixed acronym or word, and a subject | Choose a word for each letter yourself, then check them with `compose` |
| A word the acronym must sound like | `sounds_like`, pick an acronym, then write its phrase with `compose` |
| An acronym and its phrase, to check | `compose` with every word |

Set `language` to the language of the phrase. In `sounds_like`, it also sets the pronunciation: "rocket" gives ROCAT in English and ROCAITE in French.

## Write a phrase about a subject

Give `compose` a word for every group. It then returns that one phrase, or an error that names the word that doesn't fit. BRIDGE, for a bot that reviews infrastructure drift:

```json
{
  "language": "en",
  "letters": "BRIDGE",
  "groups": [
    { "position": 1, "word": "bot" },
    { "position": 2, "word": "reviewing", "link": "for" },
    { "position": 3, "word": "infrastructure" },
    { "position": 4, "word": "drift" },
    { "position": 5, "word": "governance", "link": "and" },
    { "position": 6, "word": "errors" }
  ]
}
```

Result: `Bot for Reviewing Infrastructure Drift and Governance Errors`

- Start from your own vocabulary. `compose` accepts words that aren't in the dictionary, such as "kubernetes".
- Put linking words in `link`. They don't count as letters.
- Any group without a `word` is drawn at random, and won't fit the subject.
- Each group is the beginning of a word. `BRIDGE` takes one word per letter, and `B RI D G E` needs a word in RI, such as "risk".
- When you have no idea for a letter, call `find_words` with a `type`. It sorts by frequency and can't search by meaning. Try longer beginnings, such as "secur", before you raise `limit`.

## Get more from `shorten`

`shorten` keeps the order of the words and takes 1 to 4 letters from the start of each. Linking words can be skipped. When it finds no real word, change the name and call it again: reorder the words, use synonyms, or add a word.

| Name | Real words |
|---|---|
| Log analysis tool for security teams | none |
| Platform for incident logging, observation and triage | PILOT |
| Drift review for infrastructure | DRINk, DRIp, DREIs |
| Drift review for infrastructure fleets and templates | DRIFT |

If the user's name is fixed, don't change it: use `kind: "invented"`, or offer the changed name as a separate option.

## Read the results

| Result | Meaning |
|---|---|
| `initials: true` in `shorten` | The plain acronym, such as SQL for "structured query language". It is always found, even if it can't be pronounced, unless `kind` or `contains` excludes it. |
| An acronym you expected isn't in the `shorten` list | Apart from the initials, it only lists dictionary words and names that can be pronounced. To check another one, such as STQL, pass it in `contains`. |
| `shorten` says that no acronym contains HTML | Letters only come from the start of each word, and the T of "hypertext" is in the middle. |
| A lowercase letter in an acronym: `DRINk` | No word gives this letter. Tell the user, or set `extra_before` and `extra_after` to `false`. |
| `example` in `sounds_like` | Random words that only show that the letters work. Write your own phrase. |
| `Aws`, `Ios` in a phrase from `compose` | It changes the capitals of the words. Restore AWS and iOS in your answer. |
| `Plateforme Automatisé`, `de les Outils` | It doesn't inflect or contract the French words you give. Pass "automatisée" and "des". |
| `url` | It opens the letters on the website, without the words. Always write the phrase in your answer. |

## Answer the user

Give 3 to 5 acronyms, the best first, each with its phrase and the letters of the acronym in capitals. Don't paste the whole list.

Before you answer, reread each acronym and phrase for vulgar or offensive meanings in French and English: the dictionaries aren't filtered. The tools don't check whether a name is already used by a product or a company. Say so when the user is naming something they will publish.
