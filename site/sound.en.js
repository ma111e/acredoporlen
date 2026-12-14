// Moteur des sonorités anglaises (accent américain) : même interface que Sound (sound.js), dont il reprend le découpage en lettres.
// Notation, un caractère par son (build_phon_en.py) :
//   voyelles    A hot  { cat  V duck  @ about  O law  0 cow  1 my  E bed  3 bird  e day  I ship  i bee  o go  5 boy  U book  u too
//   consonnes   C chip  D this  J jam  N ring  S shoe  T thin  Z vision  j yes ; les autres s'écrivent avec leur lettre
const SoundEn = (() => {
  const { base, original, placeRequired, chunks, rankGroups } = typeof require === 'undefined' ? Sound : require('./sound.js');

  const IPA = { A: 'ɑ', '{': 'æ', V: 'ʌ', '@': 'ə', O: 'ɔ', 0: 'aʊ', 1: 'aɪ', E: 'ɛ', 3: 'ɝ', e: 'eɪ', I: 'ɪ', o: 'oʊ', 5: 'ɔɪ', U: 'ʊ',
    C: 'tʃ', D: 'ð', J: 'dʒ', N: 'ŋ', S: 'ʃ', T: 'θ', Z: 'ʒ' };
  const ipa = p => [...p].map(c => IPA[c] || c).join('');

  // Sons confondus : cot = caught (sauf devant r : car n'est pas core), near = hear, marry = merry, tour avec ou long ou bref.
  const norm = p => p.replace(/O(?!r)/g, 'A').replace(/[Ii]r/g, 'ir').replace(/\{r/g, 'Er').replace(/ur/g, 'Ur');

  const isV = c => !!c && 'aeiouy'.includes(c);
  const isC = c => !!c && !isV(c);
  const soft = c => !!c && 'eiy'.includes(c);
  const LONG = { a: 'e', e: 'i', i: '1', o: 'o', u: 'u', y: '1' };
  const SHORT = { a: '{', e: 'E', i: 'I', o: 'A', u: 'V', y: 'I' };
  const OPEN = { a: ['e', '{', 'A'], e: ['i', 'E', 'I'], i: ['I', '1', 'i'], o: ['o', 'A'], u: ['u', 'V'], y: ['I', '1'] };

  // Lit un sigle comme un mot anglais. L'orthographe anglaise est ambiguë : chaque groupe de lettres donne les sons
  // qu'un lecteur essaierait, le plus probable d'abord. { a: sons possibles, s: voyelle seule, qui peut se réduire en schwa }
  function slots(w) {
    const n = w.length, out = [];
    const at = k => w[k] || '';
    const vowelBefore = k => /[aeiouy]/.test(w.slice(0, k));
    // u long : « you » après une labiale, k, g ou h (cube, few), sinon « ou » (tune, new)
    const you = k => !k || /[bcfghkmpv]/.test(at(k - 1)) && !/[cs]h/.test(w.slice(k - 2, k)) ? ['ju'] : at(k - 1) === 'l' || at(k - 1) === 'n' ? ['u', 'ju'] : ['u'];
    for (let i = 0; i < n;) {
      const c = at(i), d = at(i + 1), rest = w.slice(i), end = len => i + len === n;
      const put = (a, len, s) => { out.push({ a: [].concat(a), s: !!s }); i += len; };
      const first = !vowelBefore(i);
      let m;
      if (isV(c) && !(c === 'y' && isV(d) && (first || isV(at(i - 1))))) {
        // ---- voyelles suivies de r ----
        if (rest === 'ire' || rest === 'yre') { put(['13', '1r'], 3); continue; }
        if (rest === 'are') { put('Er', 3); continue; }
        if (rest === 'ere') { put(['ir', 'Er'], 3); continue; }
        if (rest === 'ore') { put('Or', 3); continue; }
        if (rest === 'ure') { put(you(i).map(u => u.replace('u', 'Ur')), 3); continue; }
        if (/^a[uw]r/.test(rest)) { put('Or', 3); continue; }
        if ((m = /^(eer|ear|air|oar|oor|our|ier)/.exec(rest)))
          { put({ eer: ['ir'], ear: end(3) ? ['ir', 'Er'] : ['ir', '3', 'Er'], air: ['Er'], oar: ['Or'], oor: ['Or', 'Ur'], our: ['03', 'Or', 'Ur'], ier: ['ir', 'i3'] }[m[1]], 3); continue; }
        if (d === 'r' && 'aeiou'.includes(c)) {
          const len = at(i + 2) === 'r' ? 3 : 2;
          if (isV(at(i + len)) && !(at(i + len) === 'e' && end(len + 1)))   // carry, very, hero, story
            put({ a: ['Er', 'Ar', '3'], e: ['Er', 'ir', '3'], i: ['ir', '1r'], o: ['Or', 'Ar'], u: [...you(i).map(u => u.replace('u', 'Ur')), '3'] }[c], len);
          else if (c === 'a') put(at(i - 1) === 'w' ? ['Or', 'Ar'] : end(len) && !first ? ['3', 'Ar'] : 'Ar', len);
          else if (c === 'o') put(at(i - 1) === 'w' ? ['3', 'Or'] : end(len) && !first ? ['3', 'Or'] : 'Or', len);
          else put('3', len);
          continue;
        }
        // ---- groupes de voyelles ----
        if ((m = /^(eigh|augh|ough|igh)/.exec(rest))) { put({ eigh: 'e', augh: 'A', ough: ['o', 'A'], igh: '1' }[m[1]], m[1].length); continue; }
        if (rest === 'ign') { put('1n', 3); continue; }
        if (rest === 'ous' && !first) { put('@s', 3); continue; }
        if ((m = /^(ee|ea|ai|ay|ei|ey|oa|oo|ou|ow|oi|oy|au|aw|ui|uy)/.exec(rest)))
          { put({ ee: 'i', ea: ['i', 'E'], ai: 'e', ay: 'e', ei: ['i', 'e'], ey: ['i', 'e'], oa: 'o', oo: ['u', 'U'], ou: ['0', 'u'], ow: ['o', '0'],
            oi: '5', oy: '5', au: 'A', aw: 'A', ui: 'u', uy: '1' }[m[1]], 2); continue; }
        if (/^e[wu]/.test(rest)) { put(you(i), 2); continue; }
        if (rest === 'ue') { put(you(i), 2); continue; }
        if (rest === 'oe') { put('o', 2); continue; }
        if (rest === 'ie') { put(first ? '1' : 'i', 2); continue; }
        if (rest.startsWith('ie')) { put('i', 2); continue; }
        // ---- finales ----
        if (rest === 'ed' && !first) { put(/[td]/.test(at(i - 1)) ? 'Id' : /[cfkpsxh]/.test(at(i - 1)) ? ['t', 'd'] : 'd', 2); continue; }
        if (rest === 'age' && !first) { put(['IJ', 'eJ'], 3); continue; }
        if (c === 'e' && end(1)) { if (first) put('i', 1); else i++; continue; }   // e muet
        if (end(1)) { put({ a: ['@', 'A'], i: ['i', '1'], o: 'o', u: you(i), y: first ? '1' : ['i', '1'] }[c], 1); continue; }
        // ---- e magique : une consonne (ou th, st) puis un e final ----
        if (/^.([^aeiouywx]|th|st)e$/.test(rest)) { put(c === 'u' ? you(i) : LONG[c], 1); continue; }
        if (/^.([^aeiouywx]|th|st)ed$/.test(rest)) { put(c === 'u' ? you(i) : [LONG[c], SHORT[c]], 1); continue; }   // based, posted
        // ---- a et o devant l, i devant nd et ld ----
        if (/^al[lkdt]/.test(rest)) { if (at(i + 2) === 'k') put('A', 2); else put('A', 1); continue; }
        if (/^ol[ldt]/.test(rest)) { put(['o', 'A'], 1); continue; }
        if (rest === 'ind' || rest === 'ild') { put(['1', 'I'], 1); continue; }
        if (c === 'a' && /[wq]/.test(at(i - 1) === 'u' ? at(i - 2) : at(i - 1)) && !/[kgx]/.test(d)) { put(['A', '{'], 1, true); continue; }
        // ---- cas général : hiatus, syllabe ouverte, syllabe fermée ----
        const bare = isV(d) || (isC(d) && isV(at(i + 2)) && d !== 'x') || /^.([bcdfgkpt][lr]|[cst]h|ph)[aeiouy]/.test(rest);
        if (isV(d)) put(c === 'i' ? (/[ln]/.test(at(i - 1)) ? ['j', 'i', '1'] : ['i', '1']) : c === 'u' ? you(i) : LONG[c], 1, c === 'i');
        else if (bare) put(c === 'u' ? [...you(i), 'V'] : OPEN[c], 1, true);
        else put(c === 'e' && !first ? ['E', 'I'] : SHORT[c], 1, true);
        continue;
      }
      // ---- consonnes ----
      if (!i && /^(kn|gn|pn)/.test(rest)) { put('n', 2); continue; }
      if (!i && rest.startsWith('wr')) { put('r', 2); continue; }
      if (!i && rest.startsWith('ps')) { put('s', 2); continue; }
      if (rest === 'mb' || rest === 'mn') { put('m', 2); continue; }
      if (/^(t|s|ss)ion/.test(rest) && i) { const k = rest.indexOf('ion'); put(rest[0] === 's' && k === 1 ? ['Z@n', 'S@n'] : 'S@n', k + 3); continue; }
      if (rest === 'ture' && i) { put('C3', 4); continue; }
      if (rest.startsWith('tch')) { put('C', 3); continue; }
      if (rest.startsWith('sch')) { put(['sk', 'S'], 3); continue; }
      if (rest === 'que') { put('k', 3); continue; }
      if (rest === 'gue') { put('g', 3); continue; }
      if ((m = /^(ch|sh|th|ph|wh|ck|zh|qu)/.exec(rest)))
        { put({ ch: ['C', 'k'], sh: 'S', th: ['T', 'D'], ph: 'f', wh: 'w', ck: 'k', zh: 'Z', qu: 'kw' }[m[1]], 2); continue; }
      if (rest.startsWith('gh')) { put(i ? '' : 'g', 2); continue; }
      if (c === 'd' && d === 'g' && soft(at(i + 2))) { put('J', 2); continue; }
      if (c === 's' && d === 'c' && soft(at(i + 2))) { put('s', 2); continue; }
      if (c === 'c' && d === 'c' && soft(at(i + 2))) { put('ks', 2); continue; }
      if (c === 'g' && d === 'u' && soft(at(i + 2))) { put('g', 2); continue; }
      if (/^gu[ao]/.test(rest)) { put('gw', 2); continue; }
      if (/^ngu[ao]/.test(rest)) { put('Ngw', 3); continue; }
      if (c === 'n' && d === 'g' && !soft(at(i + 2))) { put(end(2) ? 'N' : ['Ng', 'N'], 2); continue; }
      if (rest.startsWith('ngi') || rest.startsWith('nger')) { put(['N', 'Ng', 'nJ'], 2); continue; }   // singing, finger, ginger
      if (c === 'n' && (/[kqx]/.test(d) || (d === 'c' && !soft(at(i + 2)) && at(i + 2) !== 'h'))) { put('N', 1); continue; }
      if (c === 'l' && rest === 'le' && isC(at(i - 1)) && !'lrw'.includes(at(i - 1))) { put('@l', 2); continue; }   // table
      if (c === d) { put(c === 'c' ? 'k' : c === 's' ? 's' : c === 'g' ? 'g' : c === 'j' ? 'J' : c, 2); continue; }
      switch (c) {
        case 'c': put(soft(d) ? 's' : 'k', 1); break;
        case 'g': put(!soft(d) ? 'g' : rest === 'ge' ? 'J' : ['J', 'g'], 1); break;
        case 's': put(i && (isV(d) || end(1)) && (isV(at(i - 1)) || /[bdglmnrvw]/.test(at(i - 1)))
          ? (end(1) && isV(at(i - 1)) ? ['s', 'z'] : ['z', 's']) : 's', 1); break;
        case 'x': put(i ? ['ks', 'gz'] : 'z', 1); break;
        case 'q': put('k', 1); break;
        case 'j': put('J', 1); break;
        case 'y': put('j', 1); break;
        case 'h': put(isV(d) ? 'h' : '', 1); break;
        default: put(c, 1);
      }
    }
    return out;
  }
  const read = w => slots(w).map(s => s.a[0]).join('');
  // Le sigle peut-il se lire comme ces sons ?
  function fits(w, target) {
    const t = norm(target), ss = slots(w);
    const go = (k, p) => {
      if (k === ss.length) return p === t.length;
      if (ss[k].s && t[p] === '@' && go(k + 1, p + 1)) return true;
      return ss[k].a.some(a => t.startsWith(a, p) && go(k + 1, p + a.length));
    };
    return go(0, 0);
  }

  // Un ou plusieurs mots en sons, d'après le dictionnaire, ou lus comme un sigle si le dictionnaire ne les connaît pas.
  function toPhonemes(target, phon) {
    const known = w => phon && Object.hasOwn(phon, w) ? phon[w] : '';
    return String(target).toLowerCase().replace(/’/g, "'").split(/[\s\-]+/).map(token => {
      const whole = token.replace(/[^a-z']/g, '');
      return known(whole) || known(whole.replace(/^'+|'+$/g, '')) || known(base(token)) || read(base(token));
    }).join('');
  }

  // Graphies usuelles de chaque son ou suite de sons (déjà confondus par norm).
  const GRAPH = {
    b: ['b', 'bb'], d: ['d', 'dd'], f: ['f', 'ph', 'ff'], g: ['g', 'gg', 'gu'], h: ['h'], J: ['j', 'g', 'dg'], k: ['c', 'k', 'ck', 'q'], gw: ['gu', 'gw'], Ngw: ['ngu', 'ngw'],
    l: ['l', 'll'], m: ['m', 'mm'], n: ['n', 'nn', 'kn'], N: ['ng', 'n'], p: ['p', 'pp'], r: ['r', 'wr', 'rr'], s: ['s', 'c', 'ss'],
    S: ['sh'], T: ['th'], D: ['th'], t: ['t', 'tt'], C: ['ch', 'tch'], v: ['v'], w: ['w', 'wh'], j: ['y', 'i'], z: ['z', 's', 'zz'], Z: ['zh', 's'],
    ks: ['x'], gz: ['x'], kw: ['qu'], Ng: ['ng'], 'S@n': ['tion', 'sion'], 'Z@n': ['sion'], C3: ['ture'], IJ: ['age'], '@l': ['le'], '@s': ['ous'], Al: ['all', 'al'],
    '{': ['a'], E: ['e', 'ea'], I: ['i', 'y', 'e'], A: ['o', 'a', 'au', 'aw'], V: ['u'], U: ['oo'], '@': ['a', 'e', 'o', 'i', 'u'],
    u: ['oo', 'u', 'ew', 'ou', 'ue', 'ui'], ju: ['u', 'ew', 'ue'], e: ['a', 'ai', 'ay', 'ei', 'eigh'], i: ['ee', 'ea', 'e', 'i', 'y', 'ie', 'ey'],
    1: ['i', 'y', 'igh', 'ie'], o: ['o', 'oa', 'ow', 'oe'], 0: ['ou', 'ow'], 5: ['oi', 'oy'], 3: ['er', 'ir', 'ur', 'ear', 'or', 'ar'],
    Or: ['or', 'ore', 'oar', 'oor', 'our', 'aur'], Ar: ['ar'], Er: ['air', 'are', 'ear', 'er', 'ar', 'arr', 'err'], ir: ['eer', 'ear', 'ere', 'ier', 'er', 'ir'],
    Ur: ['oor', 'our', 'ure', 'ur'], jUr: ['ure', 'ur'], 13: ['ire', 'yre'], '1r': ['ire', 'ir'], '03': ['our']
  };
  const TAILS = ['', 'e', 'b'];
  const FINAL = /^(age|ous|are|ere|ire|yre|ore|ure|ture|le|ue|oe|ie|ey)$/;   // seulement en finale
  const INNER = /^(ai|au|oi|oa|ei|ui|wh|bb|dd|gg|mm|nn|pp|rr|tt|dg|gu)$/;   // jamais en finale (sauf e muet pour dg)
  const DOUBLE = /^(bb|dd|ff|gg|ll|mm|nn|pp|rr|ss|tt|zz|ck|tch|dg)$/;   // après une seule voyelle brève
  function odd(s, ph, g, last) {
    if (last ? INNER.test(g) && g !== 'dg' : FINAL.test(g)) return true;
    if (DOUBLE.test(g) && !/(^|[^aeiouy])[aeiouy]$/.test(s)) return true;
    if (s && /^(kn|wr)$/.test(g) || g === 'wh' && /[^aeiouy]$/.test(s)) return true;
    if (g === 'q' && s && !last || g === 'i' && ph === 'j' && !/[ln]$/.test(s)) return true;
    if (g === 'a' && ph === 'A' && !/(w|wh|qu)$/.test(s)) return true;         // water, mais pas CAFI pour coffee
    if (g === 'ear' && ph === '3' && last) return true;
    // double puis consonne (PANNDA), igh ailleurs que devant t (SPIGHDER)
    if (/(^|[^aeiouy])[aeiouy](bb|dd|ff|gg|ll|mm|nn|pp|rr|ss|tt|zz)$/.test(s) && !isV(g[0])) return true;
    if (/igh$/.test(s) && g[0] !== 't') return true;
    return s[s.length - 1] === g[0];   // pas de lettre doublée par hasard
  }
  // c et g durs ou doux selon la lettre suivante
  const clash = (prev, g) => !!prev && (prev[1] === 'c' && (prev[0] === 'k') === soft(g[0]) || /^d?g$/.test(prev[1]) && prev[0] === 'J' && !soft(g[0]));

  // Graphies (12 lettres au plus) que l'on peut lire comme les sons donnés, avec leurs lettres muettes finales possibles.
  function spellings(phonemes, { max = 12, budget = 20000 } = {}) {
    const p = norm(phonemes), n = p.length, found = new Map();
    const check = core => {
      let tails = TAILS.filter(t => core.length + t.length <= max && (t !== 'b' || core.endsWith('m')) && !(t === 'e' && /([aeiouywq]|ght)$/.test(core))
        && fits(core + t, p));
      // e magique : FONE est la graphie, pas FON suivi d'un e muet
      if (!tails.includes('') && tails.includes('e')) { core += 'e'; tails = ['']; }
      if (tails.length && !found.has(core)) found.set(core, tails);
    };
    // au et aw pour le son de law, pas pour celui de coffee, que norm confond (il garde la longueur : mêmes positions)
    const steps = k => [3, 2, 1].flatMap(len => k + len <= n ? (GRAPH[p.slice(k, k + len)] || [])
      .filter(g => !/^a[uw]$/.test(g) || phonemes[k] === 'O').map(g => [p.slice(k, k + len), g]) : []);
    let nodes;
    function walk(k, s, prev) {
      if (++nodes > limit || s.length > max) return;
      if (k === n) return check(s);
      for (const [ph, g] of steps(k)) if (!clash(prev, g) && !odd(s, ph, g, k + ph.length === n)) walk(k + ph.length, s + g, [ph, g]);
    }
    // la même part de recherche pour chaque début, pour que C ne prenne pas la place de K
    const starts = n ? steps(0).filter(([ph, g]) => !odd('', ph, g, ph.length === n)) : [], limit = budget / (starts.length || 1);
    for (const [ph, g] of starts) { nodes = 0; walk(ph.length, g, [ph, g]); }
    return [...found].map(([core, tails]) => ({ core, tails }));
  }

  return { norm, ipa, base, read, fits, toPhonemes, spellings, original, placeRequired, chunks, rankGroups };
})();
globalThis.SoundEn = SoundEn;
if (typeof module !== 'undefined') module.exports = SoundEn;
