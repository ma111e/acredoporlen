// Les outils d'Acredoporlen sans la page : mêmes moteurs (sound.js, shorten.js, elide.js) et mêmes dictionnaires que le site.
// Le tirage des mots de Compose vit dans app.js, lié à la page : ses règles (BAND_ENDS, inBand, candidatesFor, inflect, parts,
// soundRow, soundResults) sont reprises ici. Les changer dans app.js demande de les changer ici.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Sound = require('../site/sound.js');
const SoundEn = require('../site/sound.en.js');
const Shorten = require('../site/shorten.js');
const Elide = require('../site/elide.js');

const FILES = {
  fr: { pack: '../site/lang/fr.js', words: 'words.js', phon: 'phon.js', voice: Sound },
  en: { pack: '../site/lang/en.js', words: 'words.en.js', phon: 'phon.en.js', voice: SoundEn }
};
const SITE_URL = 'https://ma111e.github.io/acredoporlen/';

export const MAX_GROUPS = 12;
export const BANDS = ['very_common', 'common', 'uncommon', 'rare', 'very_rare', 'rarest'];
const BAND_ENDS = [40, 150, 400, 1000, 3000, Infinity];
const CLASSES = { noun: 'NOM', adjective: 'ADJ', verb: 'VER', adverb: 'ADV' };
export const TYPES = Object.keys(CLASSES);
const TYPE_NAMES = {
  NOM: 'noun', ADJ: 'adjective', VER: 'verb', ADV: 'adverb', PRE: 'preposition', CON: 'conjunction',
  PRO: 'pronoun', ART: 'determiner', AUX: 'auxiliary', ONO: 'interjection'
};

// Une demande impossible, avec un message qui dit quoi changer
export class InputError extends Error {}

const base = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae');
const rnd = n => Math.floor(Math.random() * n);
const quote = s => `"${s}"`;

// Un dictionnaire du site : « window.X = <JSON>; » après deux lignes de commentaire
function readData(file) {
  const text = readFileSync(new URL(`../site/${file}`, import.meta.url), 'utf8');
  return JSON.parse(text.slice(text.indexOf('=', text.indexOf('window.')) + 1, text.lastIndexOf(';')));
}

// Chaque langue se charge à sa première utilisation, puis reste en mémoire
const loaded = {};
function load(code) {
  if (loaded[code]) return loaded[code];
  const { pack, words: wordFile, phon: phonFile, voice } = FILES[code];
  const words = readData(wordFile), byLetter = new Map(), byWord = new Map();
  for (const r of words) {
    r.b = base(r[0]);
    if (!byLetter.has(r.b[0])) byLetter.set(r.b[0], []);
    byLetter.get(r.b[0]).push(r);
    if (!byWord.has(r[0])) byWord.set(r[0], r);
  }
  // sans prototype : « constructor » n'est pas une prononciation
  const phon = Object.assign(Object.create(null), readData(phonFile));
  let lexicon;
  return loaded[code] = {
    code, pack: require(pack), voice, words, byLetter, byWord, phon, fit: new Map(),
    get lexicon() { return lexicon ??= Shorten.lexicon(words, phon, code); }
  };
}

const startingWith = (L, l) => (L.byLetter.get(l[0]) || []).filter(r => r.b.startsWith(l));
const canElide = (L, l) => Elide.can(l, L.pack.ELIDE, w => L.pack.elides(w));

// Les mots qu'on tire au hasard : ni mots outils, ni mots de une ou deux lettres
const drawable = (L, l, type) => startingWith(L, l).filter(r => r[0].length > 2 && !/PRO|ART|PRE|CON|AUX/.test(r[1])
  && (type ? r[1].split(' ').includes(CLASSES[type]) : /NOM|ADJ|VER|ADV/.test(r[1])));
function countWords(L, l) {
  if (!L.fit.has(l)) L.fit.set(l, drawable(L, l).length);
  return L.fit.get(l);
}

// Une tranche du classement ; presque vide (K rare), elle prend les 20 mots les plus rares de la lettre
function inBand(list, [from, to]) {
  const start = Math.min(from ? BAND_ENDS[from - 1] : 0, Math.max(0, list.length - 20));
  return list.slice(start, BAND_ENDS[to]);
}
function band(from, to) {
  const b = [BANDS.indexOf(from), BANDS.indexOf(to)];
  if (b[0] > b[1]) throw new InputError(`frequency_from (${from}) must not be rarer than frequency_to (${to}). Swap them.`);
  return b;
}

// Le mot avec ses n premières lettres en capitales, sans couper œ : MAIson, ŒUvre
const capitals = (w, n) => Shorten.mark(w, [{ at: 0, text: w }], [n]).map(p => p.t).join('');

// ---- Phrases ----
// Un segment : { l: lettres, w: mot, el: lettre élidée, own: mot donné, gardé tel quel, type, link, comma }
function draw(slots) {
  const out = slots.map(s => ({ ...s })), used = new Set(out.map(s => s.w).filter(Boolean));
  for (const s of out) {
    if (s.own) continue;
    let r, tries = 0;
    do { r = s.pool[rnd(s.pool.length)]; } while (used.has(r[0]) && ++tries < 20);
    s.w = r[0]; s.row = r; used.add(r[0]);
  }
  return out;
}
function pool(L, l, type, freq) {
  const list = inBand(drawable(L, l, type), freq);
  if (list.length) return list;
  const rest = type ? [] : startingWith(L, l).slice(0, 1);
  if (!rest.length) {
    throw new InputError(`No ${type || 'word'} in the dictionary starts with ${quote(l.toUpperCase())}. `
      + (type ? 'Choose another type for this group, or give its word.' : 'Split this group into smaller ones, or give its word.'));
  }
  return rest;
}
function text(L, slots) {
  // un adjectif tiré s'accorde avec le premier nom
  const rowOf = s => s.row || L.byWord.get(s.w.toLowerCase());
  const head = slots.find(s => s.type !== 'adjective' && rowOf(s)?.[1].startsWith('NOM'));
  const feminine = head && rowOf(head)[3] === 'f';
  const form = s => {
    const r = s.row, adj = r && (s.type === 'adjective' || (!s.type && r[1].startsWith('ADJ')));
    return adj && feminine && r[4] && base(r[4]).startsWith(s.l) ? r[4] : s.w;
  };
  return slots.map((s, i) => {
    const w = s.el ? s.el.toUpperCase() + Elide.AP + capitals(s.w, s.l.length - 1) : capitals(form(s), s.l.length);
    let before = '';
    if (s.link) {
      const [link, glued] = L.pack.link(s.link, s.el ? s.el + Elide.AP + s.w : form(s));
      before = link + (glued ? '' : ' ');
    }
    return (i ? (s.comma ? ', ' : ' ') : '') + before + w;
  }).join('');
}

// « A CRE DO » : un groupe par mot ; sans séparateur, une lettre par mot
function parseGroups(letters) {
  const groups = base(letters).split(/[^a-z]+/).filter(Boolean);
  const out = groups.length > 1 ? groups : [...(groups[0] || '')];
  if (!out.length) throw new InputError('letters must contain at least one letter from A to Z.');
  if (out.length > MAX_GROUPS) {
    throw new InputError(`An acronym can have ${MAX_GROUPS} words at most, and ${quote(letters)} asks for ${out.length}. Group letters with spaces, such as "A CRE DO".`);
  }
  return out;
}

export function compose({ language, letters, groups = [], frequency_from, frequency_to, count }) {
  const L = load(language), freq = band(frequency_from, frequency_to), ls = parseGroups(letters);
  const slots = ls.map(l => ({ l }));
  const seen = new Set();
  for (const g of groups) {
    const s = slots[g.position - 1], where = `position ${g.position}`;
    if (!s) throw new InputError(`There is no ${where}: the letters make ${ls.length} group${ls.length > 1 ? 's' : ''} (${ls.join(' ').toUpperCase()}).`);
    if (seen.has(g.position)) throw new InputError(`groups has two entries for ${where}. Merge them.`);
    seen.add(g.position);
    if (g.position === 1 && (g.link || g.comma)) throw new InputError('The first word has nothing before it, so it can\'t have a link or a comma.');
    if (g.link && !/^[\p{L}\p{M}'’ -]+$/u.test(g.link)) throw new InputError(`The link ${quote(g.link)} (${where}) can only contain letters, spaces, hyphens and apostrophes. Use comma for a comma.`);
    Object.assign(s, { type: g.type, link: g.link?.trim().replace(/'/g, Elide.AP), comma: g.comma });
    if (g.word == null) continue;
    const word = g.word.trim().replace(/'/g, Elide.AP), m = /^(\p{L})’(.+)$/u.exec(word);
    if (Elide.fits(base(word), '', s.l)) s.w = word;
    else if (m && canElide(L, s.l) && Elide.fits(base(m[2]), m[1].toLowerCase(), Elide.key(s.l, s.l[0]))) { s.w = m[2]; s.el = s.l[0]; }
    else throw new InputError(`${quote(g.word)} doesn't start with ${quote(s.l.toUpperCase())} (${where}). Choose another word or change the letters.`);
    s.own = true;
  }
  for (const s of slots) if (!s.own) s.pool = pool(L, s.l, s.type, freq);
  const wanted = slots.every(s => s.own) ? 1 : count, phrases = new Set();
  for (let t = 0; phrases.size < wanted && t < wanted * 10; t++) phrases.add(text(L, draw(slots)));
  const shown = ls.map(l => l.toUpperCase()), grouped = ls.some(l => l.length > 1);
  return {
    acronym: shown.join(''),
    phrases: [...phrases],
    url: `${SITE_URL}?lang=${language}#${shown.join(grouped ? '-' : '')}`
  };
}

// ---- Lexique ----
export function findWords({ language, starts_with, type, contains, elided, frequency_from, frequency_to, sort, limit, offset }) {
  const L = load(language), freq = band(frequency_from, frequency_to), l = base(starts_with).replace(/[’']/g, '').trim();
  if (!/^[a-z]/.test(l)) throw new InputError('starts_with must begin with a letter from A to Z.');
  if (elided && !canElide(L, l)) {
    throw new InputError('elided only works in French, when starts_with is D or L followed by a vowel or H, such as "DO".');
  }
  let list = startingWith(L, elided ? l.slice(1) : l);
  if (type === 'function') list = list.filter(r => !/NOM|ADJ|VER|ADV/.test(r[1]));
  else if (type) list = list.filter(r => r[1].split(' ').includes(CLASSES[type]));
  list = inBand(list, freq);   // la tranche avant la recherche, comme dans le lexique du site
  const q = contains && base(contains);
  if (q) list = list.filter(r => r.b.includes(q));
  if (sort === 'alphabetical') list = [...list].sort((a, b) => a[0].localeCompare(b[0], language));
  if (sort === 'random') {
    list = [...list];
    for (let i = list.length - 1; i > 0; i--) { const j = rnd(i + 1); [list[i], list[j]] = [list[j], list[i]]; }
  }
  return {
    total: list.length,
    words: list.slice(offset, offset + limit).map(r => ({
      word: (elided ? l[0] + Elide.AP : '') + r[0],
      types: r[1].split(' ').map(c => TYPE_NAMES[c] || c.toLowerCase()),
      per_million: r[2] || 0,
      ...(r[3] && { gender: r[3] === 'f' ? 'feminine' : 'masculine' }),
      ...(r[4] && { feminine: r[4] })
    }))
  };
}

// ---- Sonorités ----
function soundRows(L, phonemes, word, need, atStart) {
  const V = L.voice, orig = V.original(word), found = V.spellings(phonemes);
  const row = (core, tails) => {
    const placed = V.placeRequired(core, need, atStart);
    if (!placed) return null;
    const chunks = V.chunks(core, placed), free = chunks.filter(c => !c.word).map(c => countWords(L, c.l));
    const ease = free.length ? Math.min(...free) : Infinity;
    tails = tails.filter(t => !t || countWords(L, t) > 0);
    return ease && tails.length ? { core, tails, ease, chunks } : null;
  };
  const original = orig ? row(orig, [...new Set(['', ...(found.find(r => r.core === orig)?.tails || [])])]) : null;
  const rows = found.filter(r => r.core !== orig).map(r => row(r.core, r.tails.filter(t => r.core + t !== orig))).filter(Boolean);
  return { original, groups: V.rankGroups(rows, orig?.[0] || rows[0]?.core[0]) };
}

export function soundsLike({ language, word, must_contain = [], at_start, first_letter, limit }) {
  const L = load(language), V = L.voice, need = must_contain.map(w => w.trim());
  const phonemes = V.toPhonemes(word, L.phon);
  if (!phonemes || !V.base(word)) throw new InputError('word must contain letters from A to Z that are pronounced.');
  const bad = need.find(w => !V.base(w));
  if (bad !== undefined) throw new InputError(`must_contain has a word without letters from A to Z: ${quote(bad)}.`);
  const letter = first_letter && base(first_letter);
  if (letter && !/^[a-z]$/.test(letter)) throw new InputError('first_letter must be a single letter from A to Z.');
  const { original, groups } = soundRows(L, phonemes, word, need, at_start);
  const kept = letter ? groups.filter(g => g.letter === letter) : groups;
  // l'orthographe d'origine, puis cinq graphies par première lettre, puis le reste
  const rows = [
    ...(original && (!letter || original.core[0] === letter) ? [original] : []),
    ...kept.flatMap(g => g.rows.slice(0, 5)), ...kept.flatMap(g => g.rows.slice(5))
  ];
  const freq = [0, 1];
  const result = {
    pronunciation: `/${V.ipa(phonemes)}/`,
    total: rows.length,
    acronyms: rows.slice(0, limit).map(r => {
      const tail = r.tails.includes('') ? '' : r.tails[0];
      const slots = [...r.chunks, ...(tail ? [{ l: tail }] : [])]
        .map(c => c.word ? { l: c.l, w: c.word.toLowerCase(), own: true } : { l: c.l, pool: pool(L, c.l, undefined, freq) });
      return {
        acronym: (r.core + tail).toUpperCase(),
        ...(r === original && { original_spelling: true }),
        ...(r.tails.some(t => t && t !== tail) && { silent_endings: r.tails.filter(t => t && t !== tail).map(t => t.toUpperCase()) }),
        ...(r.ease !== Infinity && { fewest_words: r.ease }),
        example: text(L, draw(slots))
      };
    })
  };
  if (!rows.length) {
    const alone = need.length && soundRows(L, phonemes, word, [], false);
    result.note = letter && (original || groups.length)
      ? `No spelling starts with ${letter.toUpperCase()}. First letters found: ${[...new Set([...(original ? [original.core[0]] : []), ...groups.map(g => g.letter)])].join(', ').toUpperCase()}.`
      : alone && (alone.original || alone.groups.length)
        ? `No acronym that sounds like ${quote(word)} can ${at_start ? 'start with' : 'contain'} ${need.map(quote).join(', ')}. ${at_start ? 'Turn off at_start or remove a word.' : 'Remove a word.'}`
        : `No acronym of 12 letters or fewer sounds like ${quote(word)}. Try a shorter word.`;
  }
  return result;
}

// ---- Abrège ----
export function shorten({ language, name, kind, contains, extra_before, extra_after, limit }) {
  const L = load(language), full = name.trim().replace(/\s+/g, ' ');
  const tokens = Shorten.parse(full, language), status = Shorten.status(tokens);
  const small = language === 'fr' ? '"de"' : '"of"';
  if (status === 'empty') throw new InputError('name must contain letters from A to Z.');
  if (status === 'short') throw new InputError(`The name needs at least 2 words, not counting linking words such as ${small}. Add a word, or capitalize a linking word to make it count.`);
  if (status === 'long') throw new InputError(`The name can have 12 words at most, not counting linking words such as ${small}. Remove words.`);
  const found = Shorten.cuts(tokens), raw = Shorten.initials(tokens).toUpperCase(), acronyms = [], totals = {};
  const lists = {
    real: () => Shorten.realWords(found, L.lexicon, { start: extra_before, end: extra_after }),
    invented: () => Shorten.invented(found, L.lexicon, tokens)
  };
  for (const [k, list] of Object.entries(lists)) {
    if (kind !== 'all' && kind !== k) continue;
    const rows = k === 'real' ? Shorten.search(list(), contains || '') : Shorten.searchInvented(list(), found, L.lexicon, contains || '');
    totals[k] = rows.length;
    for (const r of rows.slice(0, limit)) {
      acronyms.push({ acronym: r.name, kind: k, ...(r.name === raw && { initials: true }), phrase: Shorten.mark(full, tokens, r.cut).map(p => p.t).join('') });
    }
  }
  const result = { totals, acronyms };
  if (!acronyms.length) {
    const what = kind === 'real' ? 'real word' : kind === 'invented' ? 'invented acronym' : 'acronym';
    result.note = contains ? `No ${what} of this name contains ${quote(contains)}.` : `No ${what} found for this name. Change or add a word.`;
  }
  return result;
}
