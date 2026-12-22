// Moteur d'Abréger : tire des acronymes d'un nom complet, en prenant les premières lettres de chaque mot.
// D'abord de vrais mots, avec au plus une lettre en plus de chaque côté (cLEMENCe), puis des noms inventés prononçables.
const Shorten = (() => {
  const MAX = 12, MIN = 3, MIN_NEW = 4;   // lettres d'un acronyme, sans les lettres en plus ; MAX est la limite de Composer
  const PER_WORD = 4;                     // lettres prises au plus dans un mot
  const RUN_MIN = 8;                      // un nom inventé n'a que des suites de trois lettres vues dans au moins 8 mots

  const base = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z]/g, '');

  // Petits mots : ils ne donnent aucune lettre, ou leur première (cenDres pour « de »)
  const SMALL = {
    fr: new Set('de du des le la les et a au aux en pour par sur avec un une the of and for'.split(' ')),
    en: new Set('a an the of and or for in on to by with from at as'.split(' '))
  };
  const ELIDED = /^(?:[cdjlmnst]|qu)['’]/i;

  // Les mots du nom, avec leur place dans le texte : { at, text, b : lettres a–z, small }
  function parse(text, lang = 'fr') {
    const out = [];
    const add = (at, raw, small) => {
      const b = base(raw);
      if (b) out.push({ at, text: raw.toLowerCase(), b, small: small || SMALL[lang].has(b), cap: /^\p{Lu}/u.test(raw) });
    };
    for (const m of String(text).matchAll(/[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)*/gu)) {
      let at = m.index, raw = m[0];
      for (let e; lang === 'fr' && (e = raw.match(ELIDED)); at += e[0].length, raw = raw.slice(e[0].length)) add(at, e[0], true);
      add(at, raw, false);
    }
    // Une capitale garde un petit mot (Pour, D’) : il compte comme les autres.
    // Sans aucun mot en minuscule (The National Archives, tout en capitales), les capitales ne disent rien.
    const lower = out.some(t => !t.cap);
    return out.map(({ cap, ...t }) => (lower && cap ? { ...t, small: false } : t));
  }

  function status(tokens) {
    const main = tokens.filter(t => !t.small).length;
    return !tokens.length ? 'empty' : main < 2 ? 'short' : main > MAX ? 'long' : 'ok';
  }

  // Tous les acronymes possibles : lettres -> { cut : lettres prises dans chaque mot, cost }.
  // Pour les mêmes lettres, on garde la découpe qui prend le moins aux petits mots, puis la plus régulière.
  function cuts(tokens) {
    if (status(tokens) !== 'ok') return new Map();
    let left = tokens.filter(t => !t.small).length;
    let found = new Map([['', { cut: [], cost: 0 }]]);
    for (const t of tokens) {
      if (!t.small) left--;
      const next = new Map();
      for (const [core, { cut, cost }] of found)
        for (let k = t.small ? 0 : 1; k <= Math.min(t.small ? 1 : PER_WORD, t.b.length); k++) {
          const s = core + t.b.slice(0, k), c = cost + (t.small ? k * 1000 : k * k);
          if (s.length + left > MAX) break;
          if (!next.has(s) || next.get(s).cost > c) next.set(s, { cut: [...cut, k], cost: c });
        }
      found = next;
    }
    for (const s of found.keys()) if (s.length < MIN) found.delete(s);
    return found;
  }

  // Les prononciations anglaises contiennent des milliers de noms de famille : on n'en garde que les formes
  // régulières d'un mot du dictionnaire (ducks, boxes, jumped, hoping, stopped, studies)
  const ENDING = /(?:s|es|ed|ing|er|est)$/;
  function inflected(w, real) {
    const stem = w.replace(ENDING, '');
    if (stem === w) return false;
    return [w.replace(/[sd]$/, ''), stem, stem + 'e', stem.replace(/i$/, 'y'), stem.replace(/([b-df-hj-np-tv-z])\1$/, '$1')]
      .some(x => x !== w && x.length >= MIN && real.has(x));
  }

  // Les mots du dictionnaire, puis les formes que seul Lexique donne (pluriels, verbes conjugués),
  // et les suites de lettres de la langue, pour juger les noms inventés.
  function lexicon(words, phon, lang = 'fr') {
    const entries = [], real = new Set(), tri = new Map(), bi = new Map();
    const plain = /^[a-zà-öø-ÿœæ]+$/;
    const add = (w, freq, form) => {
      if (!plain.test(w)) return false;
      const b = base(w);
      if (b.length < MIN || real.has(b)) return false;
      real.add(b); entries.push({ b, freq, form });
      return true;
    };
    for (const r of words) {
      if (!add(r[0], r[2] || 0, 0)) continue;
      const s = '^' + base(r[0]) + '$';
      for (let i = 0; i + 2 < s.length; i++) {
        const t = s.slice(i, i + 3), p = s.slice(i, i + 2);
        tri.set(t, (tri.get(t) || 0) + 1); bi.set(p, (bi.get(p) || 0) + 1);
      }
    }
    const known = lang === 'en' && new Set(real);
    for (const w in phon || {}) if (!known || inflected(w, known)) add(w, 0, 1);
    return { entries, real, tri, bi };
  }

  const row = (pre, core, post, found) => ({ name: pre + core.toUpperCase() + post, pre, core, post, cut: found.cut });

  function realWords(found, lex, { start, end }) {
    if (!found.size) return [];
    const firsts = new Set([...found.keys()].map(s => s[0])), rows = [];
    for (const { b, freq, form } of lex.entries) {
      const n = b.length;
      if (n > MAX + 2) continue;
      const here = firsts.has(b[0]), after = start && firsts.has(b[1]);
      if (!here && !after) continue;
      // sans lettre en plus, puis une seule (au début ou à la fin, selon la meilleure découpe), puis deux
      let best = here && found.has(b) ? ['', b, ''] : null;
      if (!best) {
        const pre = after && found.get(b.slice(1)), post = end && here && found.get(b.slice(0, -1));
        if (post && (!pre || post.cost <= pre.cost)) best = ['', b.slice(0, -1), b[n - 1]];
        else if (pre) best = [b[0], b.slice(1), ''];
        else if (after && end && found.has(b.slice(1, -1))) best = [b[0], b.slice(1, -1), b[n - 1]];
      }
      if (best) rows.push({ ...row(...best, found.get(best[1])), freq, form });
    }
    return rows.sort((x, y) => x.pre.length + x.post.length - y.pre.length - y.post.length
      || x.form - y.form || y.freq - x.freq || x.name.localeCompare(y.name))
      .map(({ freq, form, ...r }) => r);
  }

  // À quel point un nom inventé ressemble à un mot de la langue ; null si une de ses suites de lettres est trop rare
  function score(core, { tri, bi }) {
    const s = '^' + core + '$';
    let sum = 0;
    for (let i = 0; i + 2 < s.length; i++) {
      const c = tri.get(s.slice(i, i + 3)) || 0;
      if (c < RUN_MIN) return null;
      sum += Math.log(c / bi.get(s.slice(i, i + 2)));
    }
    return sum / core.length;
  }

  // Les initiales du nom, sans les petits mots : SQL, SCUBA
  const initials = tokens => tokens.map(t => t.small ? '' : t.b[0]).join('');

  // Les initiales viennent toujours en premier, même imprononçables ou de deux lettres, sauf si elles sont un vrai mot
  function invented(found, lex, tokens) {
    const rows = [], raw = initials(tokens);
    for (const [core, f] of found) {
      if (core.length < MIN_NEW || core === raw || lex.real.has(core)) continue;
      const s = score(core, lex);
      if (s == null) continue;
      // nom long, lettres au-delà de deux par mot, lettres des petits mots : moins bien classés
      const small = Math.floor(f.cost / 1000), long = f.cut.reduce((a, k) => a + Math.max(0, k - 2), 0);
      rows.push({ ...row('', core, '', f), s: s - .25 * (Math.max(0, core.length - 6) + small + long) });
    }
    const list = rows.sort((a, b) => b.s - a.s || a.core.length - b.core.length || a.name.localeCompare(b.name))
      .map(({ s, ...r }) => r);
    return raw && !lex.real.has(raw) ? [row('', raw, '', { cut: tokens.map(t => t.small ? 0 : 1) }), ...list] : list;
  }

  // Le début d'un mot qui couvre ses k premières lettres a–z, sans couper œ ni un accent séparé
  function headLength(text, k) {
    let n = 0, at = 0;
    for (const c of text) {
      const l = base(c).length;
      if (n >= k && !/\p{M}/u.test(c)) break;
      n += l; at += c.length;
    }
    return k ? at : 0;
  }

  // Le nom complet en minuscules, découpé en morceaux ; ceux de l'acronyme (on) sont en capitales
  function mark(text, tokens, cut) {
    const out = [];
    let at = 0;
    const push = (t, on) => { if (t) out.push({ t: on ? t.toUpperCase() : t.toLowerCase(), on }); };
    tokens.forEach((tk, i) => {
      const len = headLength(tk.text, cut[i]);
      if (!len) return;
      push(text.slice(at, tk.at), false);
      push(text.slice(tk.at, tk.at + len), true);
      at = tk.at + len;
    });
    push(text.slice(at), false);
    return out;
  }

  // Les segments pour Composer : les petits mots sans lettre deviennent la liaison du mot suivant.
  // Composer écrit lui-même d’ et l’ devant une voyelle ; un D’ ou L’ gardé forme un seul segment avec son mot (D’Outils).
  function slots(tokens, cut) {
    const out = [];
    let lia = [], el = '';
    tokens.forEach((t, i) => {
      const elided = /^[dl]['’]$/.test(t.text);
      if (!cut[i]) { lia.push(elided ? t.text[0] + 'e' : t.text); return; }
      if (elided && cut[i + 1]) { el = t.text[0]; return; }
      const s = { l: el + t.b.slice(0, cut[i]), w: t.text, lia: out.length ? lia.join(' ') : '' };
      if (el) s.el = el;
      out.push(s);
      lia = []; el = '';
    });
    return out;
  }

  // Les acronymes dont le nom contient la recherche, sans tenir compte des capitales, des accents ni des signes
  function search(rows, q) {
    const b = base(q);
    return b ? rows.filter(r => base(r.name).includes(b)) : rows;
  }

  // L'acronyme que le nom peut donner mot pour mot, même imprononçable (SQL) ; null s'il est impossible ou s'il est un vrai mot
  function named(found, lex, name) {
    const b = base(name);
    return found.has(b) && !lex.real.has(b) ? row('', b, '', found.get(b)) : null;
  }

  // La recherche dans les noms inventés. Un acronyme cherché en entier vient en premier, même imprononçable.
  // Si aucun nom prononçable ne convient, les autres découpes comptent aussi, la plus régulière d'abord.
  function searchInvented(rows, found, lex, q) {
    const b = base(q);
    if (!b) return rows;
    const hits = search(rows, q), exact = named(found, lex, b);
    if (exact) return [exact, ...hits.filter(r => r.core !== b)];
    if (hits.length) return hits;
    return [...found].filter(([core]) => core.includes(b) && !lex.real.has(core))
      .sort(([x, f], [y, g]) => f.cost - g.cost || x.length - y.length || x.localeCompare(y))
      .map(([core, f]) => row('', core, '', f));
  }

  return { MAX, base, parse, status, cuts, lexicon, realWords, initials, invented, mark, slots, search, named, searchInvented };
})();
globalThis.Shorten = Shorten;
if (typeof module !== 'undefined') module.exports = Shorten;
