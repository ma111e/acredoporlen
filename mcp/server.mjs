#!/usr/bin/env node
// Serveur MCP d'Acredoporlen, sur l'entrée et la sortie standard. Voir README.md.
// stdout ne porte que le protocole : les messages vont sur stderr.
import { readFileSync } from 'node:fs';
import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { z } from 'zod';
import { BANDS, InputError, MAX_GROUPS, TYPES, compose, findWords, shorten, soundsLike } from './engine.mjs';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

const INSTRUCTIONS = `Acredoporlen finds acronyms in French and English from real dictionaries.
- shorten: the user has a full name and wants its acronym.
- sounds_like: the user has a word and wants an acronym pronounced like it.
- compose: the user has the letters and wants the words. Pass your own words in groups to check that they spell the acronym.
- find_words: list dictionary words for a letter or a group of letters.
Words that compose and sounds_like draw are random, so the phrases rarely make sense as they are. To write a phrase on a subject, look for words with find_words, then pass them to compose.
The dictionaries are complete: they include vulgar and offensive words, which can be drawn. Check the words before you show them.`;

const language = z.enum(['fr', 'en']).describe('Language of the words and of the pronunciation');
const frequencyFrom = z.enum(BANDS).default('very_common').describe('Most common words to use. The bands are explained in frequency_to');
const frequencyTo = value => z.enum(BANDS).default(value)
  .describe('Rarest words to use. A band is a rank among the words of the same type that start with the same letters: very_common is 1 to 40, common 41 to 150, uncommon 151 to 400, rare 401 to 1000, very_rare 1001 to 3000, rarest is the rest');

const TOOLS = [
  {
    name: 'compose',
    title: 'Compose a phrase from letters',
    description: 'Match a word to each letter, or group of letters, of an acronym. Words are drawn at random from the dictionary unless you give them in groups. A word you give must start with its letters, and is not inflected. The letters of the acronym are in capitals in each phrase.',
    run: compose,
    input: z.strictObject({
      language,
      letters: z.string().min(1).max(200).describe(`Letters of the acronym. Without spaces, each letter gets a word: "NASA". Spaces make groups: "A CRE DO" gets one word in A, one in CRE and one in DO. ${MAX_GROUPS} groups at most`),
      groups: z.array(z.strictObject({
        position: z.int().min(1).max(MAX_GROUPS).describe('Which group this is about, starting from 1'),
        word: z.string().trim().min(1).max(60).optional().describe('Word to use. It can be missing from the dictionary. In French, D and L groups also accept an elided word: "d\'outils" for DO'),
        type: z.enum(TYPES).optional().describe('Type of word to draw'),
        link: z.string().trim().min(1).max(30).optional().describe('Linking words before the word, such as "of the" or "de". "de", "le" and "la" are elided, and "a" becomes "an", when needed'),
        comma: z.boolean().optional().describe('Put a comma before the word')
      })).max(MAX_GROUPS).optional().describe('Choices for some of the groups. The others are drawn at random'),
      frequency_from: frequencyFrom,
      frequency_to: frequencyTo('common'),
      count: z.int().min(1).max(20).default(5).describe('Number of phrases. Only one is returned when every word is given')
    }),
    output: z.object({
      acronym: z.string(),
      phrases: z.array(z.string()),
      url: z.string().describe('Page that opens these letters on the Acredoporlen site. It does not contain the words')
    })
  },
  {
    name: 'find_words',
    title: 'Find words in the dictionary',
    description: 'List the dictionary words that start with given letters, with their type and frequency. Use it to choose the words of an acronym.',
    run: findWords,
    input: z.strictObject({
      language,
      starts_with: z.string().trim().min(1).max(40).describe('First letters of the words, without accents: "D" or "DO"'),
      type: z.enum([...TYPES, 'function']).optional().describe('Keep one type of word. "function" is for words such as "with" or "they"'),
      contains: z.string().trim().min(1).max(40).optional().describe('Keep the words that contain these letters'),
      elided: z.boolean().default(false).describe('French only. For D or L followed by a vowel or H, list elided words instead: "d\'outil" for DO. Aspirated H words are not excluded'),
      frequency_from: frequencyFrom,
      frequency_to: frequencyTo('rarest'),
      sort: z.enum(['frequency', 'alphabetical', 'random']).default('frequency').describe('"frequency" puts the most common words first'),
      limit: z.int().min(1).max(200).default(40).describe('Number of words to return'),
      offset: z.int().min(0).default(0).describe('Number of words to skip, to read the next page. Not useful with a random sort')
    }),
    output: z.object({
      total: z.number().describe('Number of words found, before limit and offset'),
      words: z.array(z.object({
        word: z.string(),
        types: z.array(z.string()),
        per_million: z.number().describe('Occurrences per million words. 0 when unknown or very rare'),
        gender: z.enum(['masculine', 'feminine']).optional(),
        feminine: z.string().optional().describe('Feminine form')
      }))
    })
  },
  {
    name: 'sounds_like',
    title: 'Find acronyms that sound like a word',
    description: 'Find acronyms of 12 letters or fewer that are pronounced like a word: BISTRAU for "bistro" in French, ROCAT for "rocket" in English. Each comes with an example phrase of random words.',
    run: soundsLike,
    input: z.strictObject({
      language,
      word: z.string().trim().min(1).max(60).describe('The word, or a few words, that the acronym must sound like'),
      must_contain: z.array(z.string().trim().min(1).max(60)).max(6).optional().describe('Words that the phrase must contain. The acronym must include the first letter of each'),
      at_start: z.boolean().default(false).describe('Put the first word of must_contain at the start of the acronym'),
      first_letter: z.string().trim().min(1).max(2).optional().describe('Keep the acronyms that start with this letter'),
      limit: z.int().min(1).max(100).default(20).describe('Number of acronyms to return')
    }),
    output: z.object({
      pronunciation: z.string().describe('Pronunciation of the word, in the International Phonetic Alphabet'),
      total: z.number().describe('Number of acronyms found, before limit'),
      acronyms: z.array(z.object({
        acronym: z.string(),
        original_spelling: z.boolean().optional().describe('The acronym is spelled like the word'),
        silent_endings: z.array(z.string()).optional().describe('Letters that can be added at the end without changing the sound'),
        fewest_words: z.number().optional().describe('Number of words available for the letter that has the fewest. The higher it is, the easier the phrase is to write'),
        example: z.string()
      })),
      note: z.string().optional().describe('Why nothing was found, and what to change')
    })
  },
  {
    name: 'shorten',
    title: 'Find the acronyms of a full name',
    description: 'Find the acronyms of a full name, using the first letters of its words: PACS for "pacte civil de solidarité". The name must have 2 to 12 words, not counting linking words such as "of" or "de". Capitalize a linking word to make it count.',
    run: shorten,
    input: z.strictObject({
      language,
      name: z.string().min(1).max(500).describe('The full name'),
      kind: z.enum(['all', 'real', 'invented']).default('all').describe('"real" is a word from the dictionary. "invented" is a made-up name that looks like a word of the language, or the initials of the name when they are not a real word'),
      contains: z.string().trim().min(1).max(20).optional().describe('Keep the acronyms that contain these letters. An acronym given in full is listed even if it can\'t be pronounced'),
      extra_before: z.boolean().default(true).describe('Allow real words with one more letter, not from the name, at the start'),
      extra_after: z.boolean().default(true).describe('Allow real words with one more letter, not from the name, at the end'),
      limit: z.int().min(1).max(200).default(20).describe('Number of acronyms to return for each kind')
    }),
    output: z.object({
      totals: z.object({ real: z.number().optional(), invented: z.number().optional() }).describe('Number of acronyms found for each kind, before limit'),
      acronyms: z.array(z.object({
        acronym: z.string().describe('A lowercase letter does not come from the name: cLEMENCe'),
        kind: z.enum(['real', 'invented']),
        initials: z.boolean().optional().describe('The acronym is the first letter of each word, not counting linking words'),
        phrase: z.string().describe('The full name, with the letters of the acronym in capitals')
      })),
      note: z.string().optional().describe('Why nothing was found, and what to change')
    })
  }
];

function build() {
  const server = new McpServer({ name: 'acredoporlen', title: 'Acredoporlen', version }, { instructions: INSTRUCTIONS });
  for (const { name, title, description, input, output, run } of TOOLS) {
    server.registerTool(name, {
      title, description, inputSchema: input, outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false }
    }, args => {
      try {
        const result = run(args);
        return { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result };
      } catch (e) {
        // une demande impossible se corrige ; le reste est un défaut du serveur, avec sa trace sur stderr
        if (!(e instanceof InputError)) console.error(`acredoporlen: ${name} failed`, e);
        const text = e instanceof InputError ? e.message : `Internal error in ${name}: ${e.message}`;
        return { content: [{ type: 'text', text }], isError: true };
      }
    });
  }
  return server;
}

serveStdio(build, { onerror: e => console.error('acredoporlen:', e.message) });
