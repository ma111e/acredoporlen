// Moteur des sonorités : prononce un sigle, le compare à un mot, propose des graphies.
// Notation de Lexique 3.83 : R a e i t s E l k p o @ d m n j ° b y § f z v O g u Z 5 S w 9 2 8 N G 1 x
const Sound = (() => {
  // Voyelles confondues dans un sigle : é = è = e muet (SEPA se lit « sépa »), o ouvert = fermé, eu = œ, in = un.
  const MERGES = { E: 'e', '°': 'e', O: 'o', 9: '2', 1: '5' };
  const norm = p => [...p].map(c => MERGES[c] || c).join('');

  const IPA = { R: 'ʁ', E: 'ɛ', O: 'ɔ', '@': 'ɑ̃', '§': 'ɔ̃', 5: 'ɛ̃', 1: 'œ̃', 2: 'ø', 9: 'œ', '°': 'ə', S: 'ʃ', Z: 'ʒ', N: 'ɲ', G: 'ŋ', 8: 'ɥ' };
  const ipa = p => [...p].map(c => IPA[c] || c).join('');

  const base = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z]/g, '');

  const V = 'aeiouy';
  const isV = c => !!c && V.includes(c);
  const SILENT_END = 'dtsxzpg';

  // Lit une suite de lettres a–z comme un sigle prononcé d'un seul mot.
  function read(w) {
    const out = [];
    const n = w.length;
    const at = k => w[k] || '';
    // dernière lettre prononçable : une consonne muette ou un e final ne se lisent pas
    // x final : muet après i ou u (chevaux, prix, voix, flux), « ks » ailleurs (pax, index, box, lynx)
    let end = n;
    if (end > 1 && SILENT_END.includes(at(end - 1)) && !/^(er|ez|et)$/.test(w.slice(end - 2))
      && (at(end - 1) !== 'x' || /[iu]/.test(at(end - 2)))) end--;
    const muteE = k => at(k) === 'e' && k === end - 1 && /[aeiouy]/.test(w.slice(0, k));   // e final muet
    const nasalOK = k => !isV(at(k)) && at(k) !== 'n' && at(k) !== 'm';   // lettre après la voyelle nasale
    for (let i = 0; i < end;) {
      const c = at(i), d = at(i + 1), e = at(i + 2), s = w.slice(i);
      const push = (p, len) => { if (p) out.push(p); i += len; };
      // fins -er, -ez, -et
      if (i === n - 2 && /^(er|ez)$/.test(s) && i > 0) { push('e', 2); continue; }
      if (i === n - 2 && s === 'et' && i > 0) { push('E', 2); continue; }
      if (s.startsWith('eau')) { push('o', 3); continue; }
      if (/^(ain|ein|aim|eim)/.test(s) && nasalOK(i + 3) && i + 3 <= end) { push('5', 3); continue; }
      if (c === 'i' && d === 'e' && e === 'n' && nasalOK(i + 3) && i + 3 <= end) { out.push('j'); push('5', 3); continue; }
      if (/^(an|am|en|em)/.test(s) && nasalOK(i + 2) && i + 2 <= end) { push('@', 2); continue; }
      if (/^(on|om)/.test(s) && nasalOK(i + 2) && i + 2 <= end) { push('§', 2); continue; }
      if (/^(in|im|yn|ym)/.test(s) && nasalOK(i + 2) && i + 2 <= end) { push('5', 2); continue; }
      if (/^(un|um)/.test(s) && nasalOK(i + 2) && i + 2 <= end) { push('1', 2); continue; }
      // -ail, -eil en fin de mot, -aill-, -eill- : travail, soleil, paille (mais aile se lit « èl »)
      if (/^[ae]il/.test(s) && (i + 3 === n || at(i + 3) === 'l')) { out.push(c === 'a' ? 'a' : 'E'); push('j', at(i + 3) === 'l' ? 4 : 3); continue; }
      if (s.startsWith('ill')) { if (!isV(at(i - 1))) out.push('i'); push('j', 3); continue; }
      if (s.startsWith('oeu')) { push('2', 3); continue; }
      if (s.startsWith('eu')) { push('2', 2); continue; }
      if (s.startsWith('au')) { push('o', 2); continue; }
      if (s.startsWith('ou')) { push('u', 2); continue; }
      if (s.startsWith('oi')) { out.push('w'); push('a', 2); continue; }
      if (/^(ai|ei)/.test(s)) { push('E', 2); continue; }
      if (/^(ch|sh)/.test(s)) { push('S', 2); continue; }
      if (s.startsWith('ph')) { push('f', 2); continue; }
      if (s.startsWith('th')) { push('t', 2); continue; }
      if (s.startsWith('gn')) { push('N', 2); continue; }
      if (s.startsWith('qu')) { push('k', 2); continue; }
      if (s.startsWith('ck')) { push('k', 2); continue; }
      if (c === 'g' && d === 'u' && isV(e)) { push('g', 2); continue; }
      if (c === 'c' && d === 'c' && 'eiy'.includes(e) && e) { out.push('k'); push('s', 2); continue; }
      // consonne doublée : un seul son
      if (c === d && !isV(c) && c !== 'c') { i++; continue; }
      switch (c) {
        case 'a': push('a', 1); break;
        case 'o': push('o', 1); break;
        case 'u': push(isV(d) && d !== 'u' ? '8' : 'y', 1); break;
        case 'i': push(isV(d) && !muteE(i + 1) ? 'j' : 'i', 1); break;
        case 'y': push(isV(d) && !muteE(i + 1) && (i === 0 || isV(at(i - 1))) ? 'j' : 'i', 1); break;
        case 'e': push(muteE(i) ? '' : 'e', 1); break;   // e final muet après une autre voyelle
        case 'c': push('eiy'.includes(d) && d ? 's' : 'k', 1); break;
        case 'g': push('eiy'.includes(d) && d ? 'Z' : 'g', 1); break;
        case 's': push(isV(at(i - 1)) && isV(d) ? 'z' : 's', 1); break;
        case 'x': out.push('k'); push('s', 1); break;
        case 'q': case 'k': push('k', 1); break;
        case 'j': push('Z', 1); break;
        case 'h': push('', 1); break;
        case 'r': push('R', 1); break;
        default: push(c, 1);
      }
    }
    return out.join('');
  }

  // Lettres élidées : c', l', d', j', qu', n', s', m', t'
  const ELIDE = { c: 's', l: 'l', d: 'd', j: 'Z', n: 'n', s: 's', m: 'm', t: 't', qu: 'k' };
  const LETTERS = /[^a-zàâäçéèêëîïôöùûüÿœæ]/g;

  // Une cible (un ou plusieurs mots) en sons, d'après Lexique, ou lue comme un sigle si Lexique ne la connaît pas.
  function toPhonemes(target, phon) {
    const out = [];
    for (const token of String(target).toLowerCase().replace(/’/g, "'").split(/\s+/)) {
      // mots composés et élisions connus de Lexique tels quels : week-end, c'est-à-dire, aujourd'hui
      const whole = token.replace(/[^a-zàâäçéèêëîïôöùûüÿœæ'\-]/g, '');
      if (phon && whole.length > 1 && phon[whole]) { out.push(phon[whole]); continue; }
      for (const m of token.matchAll(/([^'\-]+)('?)/g)) {
        const w = m[1].replace(LETTERS, '');
        if (!w) continue;
        if (m[2] && ELIDE[w]) out.push(ELIDE[w]);
        else if (phon && phon[w]) out.push(phon[w]);
        else out.push(read(base(w)));
      }
    }
    return out.join('');
  }

  // Graphies usuelles de chaque son (sons déjà confondus par norm). Les autres sons s'écrivent avec leur lettre.
  const GRAPH = {
    k: ['c', 'k', 'q', 'qu', 'ck'], s: ['s', 'ss', 'c'], z: ['z', 's'], Z: ['j', 'g'], g: ['g', 'gu'],
    f: ['f', 'ph'], S: ['ch', 'sh'], N: ['gn'], R: ['r', 'rr'], j: ['i', 'y', 'ill'], 8: ['u'],
    a: ['a'], i: ['i', 'y'], y: ['u'], u: ['ou'], o: ['o', 'au', 'eau'], 2: ['eu'],
    e: ['e', 'ai', 'ei', 'er', 'ez'], '@': ['an', 'en', 'am', 'em'], '§': ['on', 'om'], 5: ['in', 'ain', 'ein', 'un', 'im', 'en'],
    wa: ['oi'], ks: ['x'], ij: ['ill'], ej: ['eil', 'eill'], aj: ['ail', 'aill']
  };
  const TAILS = ['', 'd', 't', 's', 'x', 'e', 'p', 'g'];
  const soft = g => /^[eiy]/.test(g);
  // x muet après i ou u (chevaux, prix), p et g après une nasale (champ, long), d t s après une voyelle, r ou une nasale, e partout
  const tailFits = (core, t) => (t !== 'x' || /[iu]$/.test(core)) && (!/^[pg]$/.test(t) || /[nm]$/.test(core))
    && (!/^[dts]$/.test(t) || /[aeiouyrnm]$/.test(core));   // canard, petit, grand ; pas TASD
  // Taille les branches impossibles avant la relecture : c et g durs ou doux selon la lettre suivante, s entre voyelles.
  function clash(prev, g) {
    if (!prev) return false;
    const [p, pg] = prev, last = pg[pg.length - 1];
    if (last === 'c' && (p === 'k' ? soft(g) : p === 's' && !soft(g))) return true;
    if (last === 'g' && pg.length === 1 && (p === 'g' ? soft(g) : p === 'Z' && !soft(g))) return true;
    if (pg === 's' && p === 'z' && !isV(g[0])) return true;
    return false;
  }

  // Graphies (12 lettres au plus) qui se lisent comme les sons donnés, avec leurs lettres muettes finales possibles.
  function spellings(phonemes, { max = 12, budget = 20000 } = {}) {
    const p = [...norm(phonemes)], n = p.length, want = norm(phonemes), found = new Map();
    let nodes = 0;
    const check = core => {
      if (found.has(core)) return;
      const tails = TAILS.filter(t => core.length + t.length <= max && tailFits(core, t) && norm(read(core + t)) === want);
      if (tails.length) found.set(core, tails);
    };
    (function walk(k, s, prev) {
      if (++nodes > budget || s.length + (n - k) > max) return;
      if (k === n) {
        check(s);   // la relecture tranche : POLIC ne passe qu'avec son e final
        return;
      }
      const steps = [[p[k], 1]];
      const pair = p[k] + (p[k + 1] || '');
      if (GRAPH[pair] && pair.length === 2) steps.push([pair, 2]);
      for (const [ph, len] of steps)
        for (const g of GRAPH[ph] || [ph.toLowerCase()]) {
          if (clash(prev, g)) continue;
          const last = k + len === n;
          if (/^(ss|rr)$/.test(g) && !isV(s[s.length - 1])) continue;     // ss, rr seulement après une voyelle
          if (!s && g === 'ck') continue;                                 // pas de ck au début
          if (last && g === 'rr') continue;                               // ni de rr à la fin
          if (!last && /^(er|ez)$/.test(g)) continue;                     // -er, -ez seulement en finale
          if (prev && prev[0] === 'j' && /[iy]$/.test(prev[1]) && /^[iy]/.test(g)) continue;   // pas de ii ni yi
          if (prev && /[iy]$/.test(prev[1]) && g.startsWith('ill')) continue;                   // ni FYILL, SOLAIILL
          walk(k + len, s + g, [ph, g]);
        }
    })(0, '', null);
    return [...found].map(([core, tails]) => ({ core, tails }));
  }

  // L'orthographe d'origine comme sigle : lettres seules, sans accents, 12 au plus.
  function original(target) {
    const b = base(target);
    return b && b.length <= 12 ? b : null;
  }

  // Place chaque mot exigé sur un morceau qui le commence (K, KI, KIOS pour kiosque), sans chevauchement.
  // Au plus tôt, puis le plus long ; avec atStart, le premier mot est au début. null si impossible.
  function placeRequired(spelling, words, atStart) {
    const ws = words.map(w => ({ word: w, b: base(w) })).filter(w => w.b);
    const used = Array(spelling.length).fill(false), out = [];
    const tryWord = k => {
      if (k === ws.length) return true;
      const { word, b } = ws[k];
      for (let at = 0; at < spelling.length; at++) {
        if (atStart && k === 0 && at > 0) break;
        let max = 0;
        while (at + max < spelling.length && max < b.length && spelling[at + max] === b[max] && !used[at + max]) max++;
        for (let len = max; len >= 1; len--) {
          for (let x = at; x < at + len; x++) used[x] = true;
          out.push({ at, len, word });
          if (tryWord(k + 1)) return true;
          out.pop();
          for (let x = at; x < at + len; x++) used[x] = false;
        }
      }
      return false;
    };
    return tryWord(0) ? out.sort((a, b) => a.at - b.at) : null;
  }

  // Le sigle en morceaux : une lettre chacun, sauf les morceaux des mots exigés.
  function chunks(spelling, placed) {
    const out = [];
    for (let i = 0; i < spelling.length;) {
      const p = placed.find(x => x.at === i);
      if (p) { out.push({ l: spelling.slice(i, i + p.len), word: p.word }); i += p.len; }
      else out.push({ l: spelling[i++] });
    }
    return out;
  }

  // Groupes par première lettre : celle de l'orthographe d'origine d'abord, puis par meilleure facilité.
  function rankGroups(rows, firstLetter) {
    const by = new Map();
    for (const r of rows) {
      const k = r.core[0];
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(r);
    }
    const groups = [...by].map(([letter, rs]) => ({
      letter,
      rows: rs.sort((a, b) => b.ease - a.ease || a.core.length - b.core.length || a.core.localeCompare(b.core))
    }));
    return groups.sort((a, b) => (b.letter === firstLetter) - (a.letter === firstLetter) || b.rows[0].ease - a.rows[0].ease);
  }

  return { MERGES, norm, ipa, base, read, toPhonemes, spellings, original, placeRequired, chunks, rankGroups };
})();
globalThis.Sound = Sound;
if (typeof module !== 'undefined') module.exports = Sound;
