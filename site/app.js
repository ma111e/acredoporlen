{
// Langue : textes, classes, liaisons et formats viennent de lang/fr.js ou lang/en.js, choisis par i18n.js
const { t: T, BANDS, CATS, FILTERS, LIAS, TAGS } = LANG;
const Voice = LANG.code === 'en' ? SoundEn : Sound;
const num = n => n.toLocaleString(LANG.locale);
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const base = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae');
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const icon = name => `<svg class="icon" aria-hidden="true"><use href="#icon-${name}"/></svg>`;
const maxSegments = 12;
const pageSize = 12;
const pageSizes = [pageSize, 25, 50, 100, 250, 1000, 0];
const pageLabel = n => n ? T.count(n, num(n), '') : T.allWords;
// Fréquence des mots tirés : des tranches du classement de chaque lettre (les 40 premiers C, puis les suivants…),
// pour que les lettres pauvres (X, W) gardent aussi leurs mots « courants ». Une fin de tranche par nom de BANDS.
const BAND_ENDS = [40, 150, 400, 1000, 3000, Infinity];
const freqLabel = () => S.freq[0] === S.freq[1] ? BANDS[S.freq[0]] : T.bandRange(BANDS[S.freq[0]], BANDS[S.freq[1]]);
const slotDefaults = { cat: 'ALL', lia: '', comma: false, el: '' };

const W = window.WORDS || [];
const byL = {}, byW = new Map();
let maxWordLength = 0;
for (const r of W) {
  r.b = base(r[0]);
  maxWordLength = Math.max(maxWordLength, r.b.length);
  const k = r.b[0];
  (byL[k] = byL[k] || []).push(r);
  if (!byW.has(r[0])) byW.set(r[0], r);
}
// Mots qui commencent par un segment (une lettre ou un groupe comme « mai »)
const segWords = l => l.length < 2 ? byL[l] || [] : (byL[l[0]] || []).filter(r => r.b.startsWith(l));
// Élisions (elide.js) : pour le segment DO, les mots en O écrits « d’Outils ». el est la lettre élidée, ou ''.
const canElide = l => Elide.can(l, LANG.ELIDE, LANG.elides);
const elidedWords = l => canElide(l) ? segWords(l.slice(1)) : [];
const slotWords = (l, el) => el ? elidedWords(l) : segWords(l);
const slotKey = sl => Elide.key(sl.l, sl.el || '');
// Ligne du lexique pour un mot élidé : une copie gardée, pour que l'ordre mélangé de la liste tienne d'un rendu à l'autre
const elRows = new Map();
function elRow(r, el) {
  const k = el + r[0];
  if (!elRows.has(k)) elRows.set(k, Object.assign([...r], { b: r.b, el }));
  return elRows.get(k);
}

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
// Thème clair / sombre : clair tant que rien n'est choisi (theme.js).
const themeNow = () => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
function renderTheme() {
  $('theme-switch').setAttribute('aria-checked', themeNow() === 'dark');
}
$('theme-switch').onclick = () => {
  const t = themeNow() === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t; store.set('acredoporlen.theme.v1', t); syncThemeColor(); renderTheme();
};
renderTheme();

const saved = store.get(LANG.stateKey, {});
let S = { name: 'ACREDOPORLEN', slots: [], active: 0, ...saved, preset: 'free', gender: 'auto', cut: 'keep' };
// [la plus courante, la plus rare] des tranches de BANDS ; l'ancien réglage « pool » allait du plus courant à la tranche choisie
{
  const okBand = n => Number.isInteger(n) && n >= 0 && n < BANDS.length;
  const f = Array.isArray(S.freq) && S.freq.every(okBand) ? S.freq : [0, okBand(S.pool) ? S.pool : 1];
  S.freq = [Math.min(...f), Math.max(...f)];
  delete S.pool;
}
// « MAI L L E » ou « MAI-L-L-E » : les groupes séparés deviennent des segments (MAIson pour MAI).
function parseName(text) {
  const groups = base(text).split(/[^a-z]+/).filter(Boolean);
  const name = groups.join('').toUpperCase();
  const seg = groups.length > 1 ? groups.map(g => g.length) : null;
  if ((seg?.length ?? name.length) > maxSegments) return null;
  return { name, seg };
}
function nameFromHash() {
  const hash = location.hash.slice(1);
  if (hash.startsWith('section-')) return null;
  try { const p = parseName(decodeURIComponent(hash)); return p?.name ? p : null; }
  catch { return null; }
}
const fromHash = nameFromHash();
if (fromHash) { if (fromHash.name !== S.name || fromHash.seg) S.seg = fromHash.seg; S.name = fromHash.name; }
// Première visite, sans autre nom dans l'adresse : la phrase du logo (LANG.START), mots non bloqués
const start = LANG.START;
if (start && !saved.name && S.name === start.name && (!fromHash?.seg || fromHash.seg.join() === start.seg.join())) {
  let at = 0;
  S.seg = start.seg;
  S.slots = start.seg.map((n, i) => ({ l: base(start.name).slice(at, at += n), w: start.words[i], lock: false, ...slotDefaults }));
}
let favs = store.get(LANG.favsKey, null) || [];
if (favs.some(f => f.ex)) { favs = favs.filter(f => !f.ex); store.set(LANG.favsKey, favs); }   // plus d'exemples dans la collection
let hist = [], listCat = null, chunkSel = null, chunkKeyShown = '';   // chunkSel : filtre Morceau du lexique, null = toutes les découpes
let stageEmpty = '';   // Sonorités : le dernier message de l’écran vide, gardé pour un simple retour sur la vue
// Nombre de mots affichés (0 = tous) et tri du lexique, gardés entre deux visites
S.pageN = S.pageN ?? pageSize;
const step = () => S.pageN || Infinity;
let shown = step();
function firstPage() {
  shown = step();
  $('lexicon-results').scrollTop = 0;
}
const collator = new Intl.Collator(LANG.code, { sensitivity: 'base' });
const frequencyFormat = new Intl.NumberFormat(LANG.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const freqHtml = f => (f ?? 0) < .005 ? `&lt;&nbsp;${frequencyFormat.format(.01)}` : frequencyFormat.format(f);
const tagsText = r => r[1].split(' ').map(c => TAGS[c] || c.toLowerCase()).join(', ');
const SORTS = {
  'freq-desc': (a, b) => b[2] - a[2],
  'freq-asc': (a, b) => a[2] - b[2],
  'alpha-asc': (a, b) => collator.compare(a[0], b[0]),
  'alpha-desc': (a, b) => collator.compare(b[0], a[0]),
  // ordre mélangé : chaque mot garde sa place tirée au sort jusqu'au prochain clic sur Mélanger la liste
  mix: (a, b) => mixKey(a) - mixKey(b)
};
S.sort = S.sort in SORTS ? S.sort : 'freq-desc';
S.tools = S.tools !== false;   // colonne des commandes du lexique, ouverte ou repliée
S.elide = S.elide !== false;   // mots élidés (d’Outils) proposés dans le lexique
let mixRound = 0;
function mixKey(r) {
  if (r.mixRound !== mixRound) { r.mixRound = mixRound; r.mixKey = Math.random(); }
  return r.mixKey;
}
const inFilter = (r, c) => c === 'ALL' || (c === 'OTHER' ? !/NOM|ADJ|VER|ADV/.test(r[1]) : r[1].split(' ').includes(c));
const curFilter = () => listCat || (S.slots[S.active] || {}).cat || 'ALL';

// Segments du nom : une lettre chacun par défaut, ou des groupes (MAI, L, L, E)
function letters() {
  const all = base(S.name).replace(/[^a-z]/g, '');
  const seg = S.seg && S.seg.reduce((a, n) => a + n, 0) === all.length ? S.seg : null;
  if (!seg) return all.slice(0, maxSegments).split('');
  let at = 0;
  return seg.slice(0, maxSegments).map(n => all.slice(at, at += n));
}
const segLabel = () => letters().map(l => l.toUpperCase()).join(letters().some(l => l.length > 1) ? ' ' : '');
const hashText = () => letters().map(l => l.toUpperCase()).join(letters().some(l => l.length > 1) ? '-' : '');
const syncSeg = () => { S.seg = S.slots.some(s => s.l.length > 1) ? S.slots.map(s => s.l.length) : null; };
const has = (r, c) => c === 'ALL' ? /NOM|ADJ|VER|ADV/.test(r[1]) : r[1].split(' ').includes(c);
function candidatesFor(l, cat, all, el = '') {
  const list = slotWords(l, el);
  return all ? list : list.filter(r => has(r, cat) && r[0].length > 2 && !/PRO|ART|PRE|CON|AUX/.test(r[1]));
}
const candidates = (i, all) => candidatesFor(S.slots[i].l, S.slots[i].cat, all, S.slots[i].el);
// Nombre de mots pour un morceau et une classe, pour les sonorités (mis en cache)
const fitCache = new Map();
function fitCount(l, cat) {
  const k = l + '|' + cat;
  if (!fitCache.has(k)) fitCache.set(k, candidatesFor(l, cat).length);
  return fitCache.get(k);
}
// Pluriel régulier, le même que dans build_words.py : words.js ne stocke que les pluriels qui s'en écartent.
const reg = w => /[sxz]$/.test(w) ? w : w + 's';
const isAdj = (r, cat) => cat === 'ADJ' || (cat === 'ALL' && r[1].startsWith('ADJ'));
const isVerb = (r, cat) => cat === 'VER' || (cat === 'ALL' && r[1].startsWith('VER'));
function headIndex() {
  return S.slots.findIndex(sl => { const r = byW.get(sl.w); return r && r[1].startsWith('NOM') && sl.cat !== 'ADJ'; });
}
function headGender() {
  const h = headIndex();
  return h < 0 ? 'm' : byW.get(S.slots[h].w)[3] || 'm';
}
// Un adjectif s'accorde avec le nom principal : au pluriel dès que ce nom l'est.
function inherited(i, r, cat) {
  const h = headIndex();
  return h >= 0 && h !== i && !!S.slots[h].pl && (r ? isAdj(r, cat) : cat === 'ADJ');
}
function plural(i, r, cat) {
  if (r && isVerb(r, cat)) return false;
  return !!S.slots[i].pl || inherited(i, r, cat);
}
function inflect(r, i, cat) {
  const pl = plural(i, r, cat);
  if (isAdj(r, cat) && r[4] && headGender() === 'f') return pl ? r[6] || reg(r[4]) : r[4];
  return pl ? r[5] || reg(r[0]) : r[0];
}
function form(i) {
  const sl = S.slots[i], r = byW.get(sl.w);
  if (!r) return plural(i, null, sl.cat) ? reg(sl.w) : sl.w;
  return inflect(r, i, sl.cat);
}
// Fait tourner la logique de la composition (shuffle, parts, snap…) sur d'autres lettres, puis remet tout en place
function withSlots(state, fn) {
  const keep = { name: S.name, seg: S.seg, slots: S.slots, active: S.active };
  Object.assign(S, { name: state.name, seg: state.seg, slots: state.slots, active: 0 });
  try { return fn(); } finally { Object.assign(S, keep); }
}
// ---- Découpes : morceaux possibles depuis une lettre ----
const nameLetters = () => S.slots.map(s => s.l).join('');
const slotStart = i => S.slots.slice(0, i).reduce((a, s) => a + s.l.length, 0);
// lettres i à j-1 en aussi peu de morceaux que possible
function fewest(t, i, j, limit) {
  const n = j - i;
  if (n > limit * maxWordLength) return null;
  const best = Array(n + 1).fill(Infinity), next = [];
  best[n] = 0;
  for (let k = n - 1; k >= 0; k--)
    for (let m = k + 1; m <= Math.min(n, k + maxWordLength); m++)
      if (best[m] + 1 < best[k] && segWords(t.slice(i + k, i + m)).length) { best[k] = best[m] + 1; next[k] = m; }
  if (best[0] > limit) return null;
  const out = [];
  for (let k = 0; k < n; k = next[k]) out.push(t.slice(i + k, i + next[k]));
  return out;
}
// tailles de morceau possibles pour une lettre : ont des mots, et les lettres libérées restent découpables.
// Les découpes élidées (d’o) suivent leur découpe simple ; masquées, il ne reste que celle de la lettre elle-même.
function chunkOptions(i, elisions = S.elide) {
  const t = nameLetters(), p = slotStart(i), opts = [], own = slotKey(S.slots[i]);
  const bounds = S.slots.map((_, k) => slotStart(k)).filter(b => b > p).concat(t.length);
  for (let j = p + 1; j <= Math.min(t.length, p + maxWordLength); j++) {
    const c = t.slice(p, j), e = Elide.key(c, c[0]);
    const plain = segWords(c).length > 0, elided = (elisions || e === own) && elidedWords(c).length > 0;
    if (!plain && !elided) continue;
    const absorbed = bounds.findIndex(b => b >= j);
    if (!fewest(t, j, bounds[absorbed], maxSegments - S.slots.length + absorbed)) continue;
    if (plain) opts.push(c);
    if (elided) opts.push(e);
  }
  return opts;
}
// un mot pour une lettre, même si sa classe n'en propose aucun : le plus courant du morceau
function draw(i) {
  shuffle(i);
  const sl = S.slots[i];
  if (!sl.w) sl.w = slotWords(sl.l, sl.el)[0]?.[0] || '';
}
// de, le, la devant un mot élidé donneraient « d’D’Outils » : ces liaisons-là ne se proposent pas
const liaClash = (sl, lia) => !!(sl.el && lia && LANG.link(lia, sl.w || 'a')[1]);
function setElision(sl, el) {
  sl.el = el;
  if (liaClash(sl, sl.lia)) sl.lia = '';
}
// Changer la taille du morceau d'une lettre : les lettres absorbées partent, celles libérées forment de nouveaux morceaux
function resize(i, chunk, word, fc, el = '') {
  const t = nameLetters(), p = slotStart(i), end = p + chunk.length;
  let last = i, s = p + S.slots[i].l.length;
  while (s < end) { last++; s += S.slots[last].l.length; }
  const freed = fewest(t, end, s, maxSegments - S.slots.length + last - i);
  if (!freed) return;
  remember();
  const sl = { ...S.slots[i], l: chunk };
  if (word) {   // mot choisi dans le lexique : posé et bloqué, avec la classe filtrée s'il y en a une
    sl.w = word; sl.lock = true; sl.flip = 1;
    if (/^(NOM|ADJ|VER|ADV)$/.test(fc || '')) sl.cat = fc;
  }
  setElision(sl, el);
  const keepWord = sl.w && Elide.fits(base(sl.w), el, Elide.key(chunk, el));
  if (!keepWord) { sl.w = ''; sl.lock = false; }
  const fresh = freed.map(l => ({ l, w: '', lock: false, pl: false, ...slotDefaults }));
  S.slots.splice(i, last - i + 1, sl, ...fresh);
  if (!keepWord) draw(i);
  fresh.forEach((_, k) => draw(i + 1 + k));
  syncSeg(); S.active = i;
  if (word) chunkKeyShown = i + '|' + chunk;   // mot choisi dans la liste : la section et le filtre restent tels quels
  else { listCat = chunkSel = null; firstPage(); }
  syncNameField(); render();
  if (!word) $('chunks').querySelector(`[data-c="${CSS.escape(Elide.key(chunk, el))}"]`)?.focus({ preventScroll: true });
}
// la plus longue découpe possible par laquelle commence un mot (MAI pour maison, d’O pour une ligne élidée)
const matchOf = (r, opts) => { for (let k = opts.length - 1; k >= 0; k--) if (Elide.fits(r.b, r.el, opts[k])) return opts[k]; return ''; };
// la découpe en capitales grasses au début du mot : MAIson, D’Outils ; n compte la lettre élidée
const marksHtml = ms => ms.map(([t, on]) => on ? '<b>' + esc(t) + '</b>' : esc(t)).join('');
function markW(r, n) {
  const w = r[0];
  if (w.length !== r.b.length) return (r.el ? r.el + Elide.AP : '') + esc(w);
  return marksHtml(Elide.marks(w, r.el, n));
}
function buildSlots(keep) {
  const ls = letters(), old = S.slots;
  S.slots = ls.map((l, i) => {
    const o = old[i];
    if (o && o.lia === ',') { o.lia = ''; o.comma = true; }
    if (keep && o && o.l === l) {
      delete o.pl;   // ancien réglage de pluriel
      return o;
    }
    return { l, w: '', lock: false, ...slotDefaults };
  });
  S.active = Math.min(S.active, Math.max(0, S.slots.length - 1));
}
function snap() { return JSON.stringify({ name: S.name, seg: S.seg || null, slots: S.slots }); }
function remember() { hist.push(snap()); if (hist.length > 60) hist.shift(); }
function rnd(n) { return Math.floor(Math.random() * n); }
// Les mots de la tranche de fréquence choisie, dans une liste rangée du plus au moins fréquent.
// Tranche vide ou presque pour cette lettre (K rare) : on prend ses mots les plus proches, les plus rares qu'elle ait.
function inBand(list) {
  const start = Math.min(S.freq[0] ? BAND_ENDS[S.freq[0] - 1] : 0, Math.max(0, list.length - 20));
  return list.slice(start, BAND_ENDS[S.freq[1]]);
}
function shuffle(only) {
  const used = new Set(S.slots.map(s => s.w));
  S.slots.forEach((sl, i) => {
    if (only != null ? i !== only : sl.lock) return;
    const pool = inBand(candidates(i));
    if (!pool.length) { sl.w = ''; return; }
    used.delete(sl.w);
    let w, t = 0;
    do { w = pool[rnd(pool.length)][0]; } while (used.has(w) && ++t < 20);
    sl.w = w; used.add(w); sl.flip = 1;
  });
}

function parts() {
  const out = [];
  S.slots.forEach((sl, i) => {
    let lia = i ? sl.lia : '', w = sl.w ? form(i) : '';
    const e = w ? sl.el || '' : '';   // lettre élidée devant le mot, comptée dans le sigle : D’Outils
    if (!w) w = sl.l.toUpperCase() + '…';
    if (i && sl.comma && out.length) out[out.length - 1].comma = 1;   // virgule après le mot précédent
    let el = false;   // liaison collée au mot (d’, l’)
    if (lia) [lia, el] = LANG.link(lia, e ? e + Elide.AP + w : w);
    out.push({ lia, el, w, e, k: sl.l.length });
  });
  return out;
}
// le mot avec les lettres du sigle en capitales : Maison, MAIson pour un segment, D’Outils pour un mot élidé
const wordMarks = p => Elide.marks(p.w, p.e, p.k || 1);
const wordHtml = p => marksHtml(wordMarks(p));
const asText = ps => ps.map((p, i) => (i ? ' ' : '') + (p.lia ? p.lia + (p.el ? '' : ' ') : '') + wordMarks(p).map(m => m[0]).join('') + (p.comma ? ',' : '')).join('');
const asHtml = ps => ps.map((p, i) => (i ? ' ' : '') + (p.lia ? '<span class="l">' + esc(p.lia) + (p.el ? '' : ' ') + '</span>' : '') + wordHtml(p) + (p.comma ? ',' : '')).join('');
const textHtml = t => esc(t).replace(/\p{Lu}+/gu, '<b>$&</b>');   // lettres du sigle ou mot caché (éMAIL LÉger)

// Garde le focus sur la même commande quand un bloc est redessiné
const keepFocus = (box, fn) => {
  const f = box.contains(document.activeElement) ? Object.entries(document.activeElement.dataset)[0] : null;
  fn();
  if (f) box.querySelector(`[data-${f[0]}="${f[1]}"]`)?.focus({ preventScroll: true });
};
const narrow = matchMedia('(max-width: 1023px)');
const phraseEl = $('phrase');
const readoutName = $('readout-name');
const preview = phraseEl.closest('.preview');
function fitText(el, min, max, fits) {
  el.style.fontSize = max + 'px';
  if (fits()) return;
  max--;
  while (min < max) {
    const size = Math.ceil((min + max) / 2);
    el.style.fontSize = size + 'px';
    if (fits()) min = size;
    else max = size - 1;
  }
  el.style.fontSize = min + 'px';
}
function fitPreview(nameEl, textEl) {
  if (!textEl.clientWidth) return;
  if (nameEl.clientWidth) {
    nameEl.style.removeProperty('font-size');
    const maxName = Math.floor(parseFloat(getComputedStyle(nameEl).fontSize));
    nameEl.style.fontSize = '1px';
    // Sur l’établi, la phrase garde près de la moitié de la hauteur disponible pour le texte.
    const textHeight = nameEl.clientHeight + textEl.clientHeight;
    const nameHeight = narrow.matches ? Infinity : textHeight * .54;
    fitText(nameEl, 1, maxName, () => nameEl.scrollWidth <= nameEl.clientWidth && nameEl.clientHeight <= nameHeight);
  }
  textEl.style.removeProperty('font-size');
  const maxPhrase = Math.max(12, Math.floor(parseFloat(getComputedStyle(textEl).fontSize)));
  // la plus grande taille où la phrase, avec retours à la ligne, tient entièrement dans sa boîte (12 px au plus bas)
  fitText(textEl, 12, maxPhrase, () => textEl.scrollHeight <= textEl.clientHeight && textEl.scrollWidth <= textEl.clientWidth);
}
function fitReadout() { fitPreview(readoutName, phraseEl); }
new ResizeObserver(([entry]) => {
  document.documentElement.style.setProperty('--preview-h', Math.ceil(entry.borderBoxSize[0].blockSize) + 'px');
  requestAnimationFrame(fitReadout);
}).observe(preview);
document.fonts.ready.then(fitReadout);

// La phrase : chaque espace entre deux mots ouvre le choix de liaison et de virgule
function phraseHtml(ps) {
  return ps.map((p, i) => {
    const word = wordHtml(p);
    if (!i) return word;
    const comma = ps[i - 1].comma ? `<span class="phrase-comma" role="button" tabindex="0" data-comma="${i}" aria-label="${esc(T.removeCommaBefore(cap(p.w)))}" title="${T.removeComma}">,</span>` : '';
    const label = T.gapLabel(cap(p.w), p.lia);
    return `${comma}<span class="gap${p.lia || comma ? ' has' : ''}" role="button" tabindex="0" data-gap="${i}" aria-haspopup="dialog" title="${T.linkOrComma}" aria-label="${esc(label)}"><span class="gap-marker" aria-hidden="true"> </span><span class="l">${p.lia ? esc(p.lia) + (p.el ? '' : ' ') : ''}</span></span><wbr>${word}`;
  }).join('');
}
// Règle la grille pour n touches et rend les touches vides qui finissent la dernière rangée
function fitGrid(stick, n) {
  const wide = n > 9, columns = wide ? 4 : 3, rows = Math.ceil(n / columns);
  stick.classList.toggle('wide', wide);
  stick.style.setProperty('--rows', rows);
  return '<div class="blk skeleton" aria-hidden="true"></div>'.repeat(rows * columns - n);
}
// Écran vide : la forme d'un résultat (touches en pointillé, lignes grises) au lieu d'un message.
// Le message reste dans la page pour les lecteurs d'écran.
function emptyGrid(stick) {
  stick.classList.remove('wide');
  stick.style.setProperty('--rows', 2);
  return '<div class="blk skeleton" aria-hidden="true"></div>'.repeat(6);
}
const skeletonPhrase = msg => `<span class="visually-hidden">${esc(msg)}</span><span class="phrase-skeleton" aria-hidden="true"><i></i><i></i><i></i><i></i></span>`;
// le mot d'une touche : Maison, ou d’Outils
const tileWord = i => (S.slots[i].el ? S.slots[i].el + Elide.AP : '') + cap(form(i));
function renderStick() {
  const stick = $('stick');
  const rowsBefore = getComputedStyle(stick).getPropertyValue('--rows') + stick.classList.contains('wide');
  const skeletons = S.slots.length ? fitGrid(stick, S.slots.length) : emptyGrid(stick);
  keepFocus(stick, () => {
    stick.innerHTML = S.slots.map((sl, i) => `
    <div class="blk${i === S.active ? ' act' : ''}${sl.flip ? ' flip' : ''}${sl.lock ? ' locked' : ''}" data-i="${i}">
      <button type="button" class="pick" data-sel="${i}" aria-pressed="${i === S.active}" aria-label="${esc(T.wordsFor(sl.l.toUpperCase(), i + 1, sl.w && tileWord(i)))}"><span class="pad-index" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><span class="big${sl.l.length > 1 ? ' s' + Math.min(sl.l.length, 4) : ''}" style="--segment-length:${sl.l.length}">${sl.l.toUpperCase()}</span><span class="wd">${sl.w ? esc(tileWord(i)) : `<span class="tags">${T.noWord}</span>`}</span></button>
      <span class="tile-tools"><button type="button" class="ico" data-lock="${i}" aria-pressed="${sl.lock}" title="${sl.lock ? T.unlock : T.lock}" aria-label="${T.lockNumber(i + 1)}">${icon(sl.lock ? 'lock' : 'open')}</button><button type="button" class="ico" data-re="${i}" title="${T.otherWord}" aria-label="${T.otherWordFor(i + 1)}">${icon('refresh')}</button></span>
    </div>`).join('') + skeletons;
  });
  S.slots.forEach(s => delete s.flip);
  const phrase = S.slots.length ? phraseHtml(parts()) : skeletonPhrase(T.enterLetters);
  const phraseChanged = phraseEl.innerHTML !== phrase;
  if (phraseChanged) keepFocus(phraseEl, () => { phraseEl.innerHTML = phrase; });
  const name = segLabel();
  const nameChanged = readoutName.textContent !== name;
  if (nameChanged) readoutName.textContent = name;
  $('readout-key').hidden = !S.slots.length;
  $('readout-index').innerHTML = S.slots.map((_, i) => i === S.active ? '<i class="selected"></i>' : '<i></i>').join('');
  const gridChanged = rowsBefore !== getComputedStyle(stick).getPropertyValue('--rows') + stick.classList.contains('wide');
  if (nameChanged || phraseChanged || gridChanged) fitReadout();
  const specimen = S.slots[S.active]?.l || 'a';
  $('specimen-upper').textContent = specimen.toUpperCase();
  $('specimen-lower').textContent = specimen;
  $('specimen').dataset.len = Math.min(specimen.length, 4);
}
// Réglages de la lettre choisie
function renderTools() {
  const i = S.active, sl = S.slots[i];
  $('letter-tools').hidden = !sl;
  if (!sl) return;
  const L = sl.l.toUpperCase();
  keepFocus($('letter-tools'), () => {
    $('letter-tools').innerHTML = `
      <div class="lexicon-group" role="group" aria-labelledby="lt-cat">
        <span class="lt-label" id="lt-cat">${T.wordClass}</span>
        <div class="lt-grid">${CATS.map(([v, label, short = label]) => `<button type="button" class="btn small" data-cat="${v}" aria-pressed="${v === sl.cat}" aria-label="${label}" title="${label}">${short}</button>`).join('')}</div>
      </div>
      ${i ? `<div class="lexicon-group" role="group" aria-labelledby="lt-lia">
        <span class="lt-label" id="lt-lia">${T.between}</span>
        <div class="lt-before">
          <button type="button" class="btn small comma" data-comma="${i}" aria-pressed="${!!sl.comma}" title="${sl.comma ? T.removeComma : T.addComma}" aria-label="${T.commaBefore(L)}">,</button>
          <button type="button" class="btn small" data-lia="${i}" aria-haspopup="dialog" aria-controls="lexicon-popover" aria-expanded="false" title="${T.linkBefore(L)}" aria-label="${esc(T.linkBeforeIs(L, sl.lia))}"><span>${esc(sl.lia || T.link)}</span>${icon('arrow')}</button>
        </div>
      </div>` : ''}`;
  });
}
function renderList() {
  const sl = S.slots[S.active];
  $('q').disabled = $('mix').disabled = $('sheet-open').disabled = $('tools-toggle').hidden = !sl;
  $('lexicon-toolbar').hidden = !sl || !S.tools;
  $('tools-toggle').setAttribute('aria-expanded', S.tools);
  $('tools-toggle').title = S.tools ? T.hideControls : T.showControls;
  $('pageN').querySelector('span').textContent = S.pageN ? num(S.pageN) : T.pageAll;   // le nombre seul ; le libellé complet est dans aria-label
  $('pageN').setAttribute('aria-label', S.pageN ? T.show(pageLabel(S.pageN)) : T.showAllWords);
  renderTools();
  if (!sl) {
    $('curInfo').textContent = $('barInfo').textContent = T.count(0, '0', '');
    $('list').innerHTML = $('cls').innerHTML = '';
    $('list-head').hidden = $('list-empty').hidden = $('more').hidden = true;
    return;
  }
  const q = base($('q').value.trim()).replace(/'/g, Elide.AP), fc = curFilter();
  // tous les mots qui commencent par la lettre, chacun avec la plus longue découpe possible (ou celle du filtre Morceau)
  const opts = chunkOptions(S.active);
  const own = slotKey(sl), chunkKey = S.active + '|' + own;   // la lettre active a changé : la section se réduit à cette seule lettre
  if (chunkKey !== chunkKeyShown) { chunkKeyShown = chunkKey; chunkSel = own; }
  if (chunkSel && !opts.includes(chunkSel)) chunkSel = null;
  const cutOf = r => chunkSel || matchOf(r, opts);
  // tranche de fréquence prise avant la recherche : un mot ne change pas de tranche pendant la frappe
  const searched = l => q ? l.filter(r => (r.el ? r.el + Elide.AP + r.b : r.b).includes(q)) : l;
  // les mots élidés (d’Outils) se mêlent aux autres, rangés comme eux du plus au moins fréquent
  const elOpt = opts.find(c => Elide.parse(c).el);
  let allFound = (byL[sl.l[0]] || []).filter(r => matchOf(r, opts));
  if (elOpt) allFound = allFound.concat((byL[elOpt[2]] || []).map(r => elRow(r, elOpt[0])).filter(r => matchOf(r, opts))).sort((a, b) => b[2] - a[2]);
  const found = chunkSel ? allFound.filter(r => Elide.fits(r.b, r.el, chunkSel)) : allFound;
  const unbanded = found.filter(r => inFilter(r, fc));
  const list = searched(inBand(unbanded)), all = searched(unbanded).length;
  if (S.sort !== 'freq-desc') list.sort(SORTS[S.sort]);   // les données arrivent déjà du plus au moins fréquent
  // le mot cherché passe devant, quel que soit le tri ; d'abord celui qui a les mêmes accents
  if (q) {
    const typed = $('q').value.trim().toLowerCase(), exact = r => (r.b === q) + (r[0].toLowerCase() === typed);
    list.sort((x, y) => exact(y) - exact(x));
  }
  $('mix').title = S.sort === 'mix' ? T.shuffleAgain : T.shuffleList;
  for (const b of $('list-head').querySelectorAll('[data-sort]')) {
    const [key, dir] = S.sort.split('-'), on = b.dataset.sort === key;
    b.setAttribute('aria-pressed', on);
    if (on) b.parentElement.setAttribute('aria-sort', dir === 'asc' ? 'ascending' : 'descending');
    else b.parentElement.removeAttribute('aria-sort');
    b.querySelector('.arr').textContent = on ? (dir === 'asc' ? '↑' : '↓') : '';
    b.title = b.dataset.sort === 'alpha'
      ? (on && dir === 'asc' ? T.sortZA : T.sortAZ)
      : (on && dir === 'desc' ? T.rareFirst : T.commonFirst);
  }
  const focusedFilter = $('cls').contains(document.activeElement) ? document.activeElement.dataset.f : '';
  $('cls').innerHTML = FILTERS.map(([v, t, short = t]) => {
    return `<button type="button" class="chip" data-f="${v}" aria-pressed="${v === fc}" aria-label="${t}" title="${v === sl.cat ? `${t} · ${T.letterClass}` : t}">${short}</button>`;
  }).join('');
  if (focusedFilter) $('cls').querySelector(`[data-f="${focusedFilter}"]`)?.focus({ preventScroll: true });
  // filtre Morceau : toutes les découpes, ou une seule (M, MA, MAI…)
  const focusedChunk = $('chunks').contains(document.activeElement) ? document.activeElement.dataset.c : null;
  $('chunks').innerHTML = `<button type="button" class="chip" data-c="" aria-pressed="${!chunkSel}">${T.all}</button>`
    + opts.map(c => `<button type="button" class="chip${c === own ? ' cur' : ''}" data-c="${esc(c)}" aria-pressed="${c === chunkSel}" title="${c === own ? T.currentCut : esc(T.startingWith(c.toUpperCase()))}">${esc(c.toUpperCase())}</button>`).join('');
  if (focusedChunk != null) $('chunks').querySelector(`[data-c="${CSS.escape(focusedChunk)}"]`)?.focus({ preventScroll: true });
  $('elide').setAttribute('aria-checked', S.elide);
  $('curInfo').textContent = $('barInfo').textContent = T.count(list.length, num(list.length), all > list.length ? num(all) : '');
  $('list-head').hidden = !list.length;
  const focusedWord = document.activeElement.closest('tr[data-w]')?.dataset.w;
  $('list').innerHTML = list.slice(0, shown).map(r => {
    const c = cutOf(r), on = r[0] === sl.w && c === own;
    return `<tr${on ? ' class="on"' : ''} data-w="${esc(r[0])}" data-c="${esc(c)}"><td><button type="button" class="w" aria-pressed="${on}">${markW(r, Elide.parse(c).l.length)}</button></td><td class="tags">${tagsText(r)}</td><td class="fq">${freqHtml(r[2])}</td></tr>`;
  }).join('');
  if (focusedWord) $('list').querySelector(`[data-w="${CSS.escape(focusedWord)}"] button`)?.focus({ preventScroll: true });
  $('list-empty').hidden = !!list.length;
  if (!list.length) $('list-empty').textContent = all
    ? T.noneInBand(freqLabel())
    : q && opts.some(c => q.startsWith(c)) ? T.enterToAdd($('q').value.trim()) : T.noneFound;
  $('more').hidden = list.length <= shown;
}
function renderFavs() {
  $('fav-count').textContent = T.acronyms(favs.length, num(favs.length));
  $('fav-n').textContent = $('menu-n').textContent = favs.length || '';
  $('settings-toggle').setAttribute('aria-label', T.menu(favs.length ? $('fav-count').textContent : ''));
  $('fav-open').setAttribute('aria-label', T.collection($('fav-count').textContent));
  $('copyAll').hidden = !favs.length;
  $('favs').innerHTML = favs.length ? favs.map((f, i) => `
    <div class="fav">${f.s ? `<button type="button" class="t" data-load="${i}" title="${T.resume}">${textHtml(f.t)}</button>` : `<p class="t">${textHtml(f.t)}</p>`}
      <div class="acts"><button type="button" class="ico" data-fcopy="${i}" title="${T.copy}" aria-label="${T.copyThis}">${icon('copy')}</button>
      <button type="button" class="ico" data-fdel="${i}" title="${T.remove}" aria-label="${T.removeThis}">${icon('close')}</button></div>
      ${f.x ? `<small>${esc(T.cut(f.x.toUpperCase()))}</small>` : ''}</div>`).join('') : `<p class="empty">${T.emptyCollection}</p>`;
}
function saveState() {
  store.set(LANG.stateKey, { name: S.name, preset: S.preset, gender: S.gender, freq: S.freq, slots: S.slots, active: S.active, pageN: S.pageN, sort: S.sort, tools: S.tools, elide: S.elide, seg: S.seg || null, cut: S.cut, snd: S.snd, abr: S.abr, view: S.view });
}
function render() {
  renderStick(); renderList();
  $('shuffle').disabled = $('keep').disabled = $('copy').disabled = !S.slots.length;
  $('undo').disabled = !hist.length;
  saveState();
  if (!location.hash.startsWith('#section-') && location.hash.slice(1) !== hashText()) history.replaceState(null, '', '#' + hashText());
}
let tt;
function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 1600); }
// Annonce aux lecteurs d'écran sans toast visible (le bouton montre déjà le retour)
function say(m) { const t = $('toast'); t.classList.remove('show'); t.textContent = ''; requestAnimationFrame(() => { t.textContent = m; }); }
async function copy(text, btn) {
  const done = () => btn ? flash(btn, T.copied) : toast(T.copied);
  try { await navigator.clipboard.writeText(text); done(); }
  catch { const a = document.createElement('textarea'); a.value = text; document.body.append(a); a.select(); try { document.execCommand('copy'); done(); } catch { toast(T.copyFailed); } a.remove(); }
}

// Enfoncement du bouton au clic, rejoué ici pour qu'on le voie aussi sur un appui très bref, au clavier,
// et sur les boutons que le clic vient de redessiner (on prend alors leur remplaçant).
const stillness = matchMedia('(prefers-reduced-motion: reduce)');
function press(e) {
  let b = e.target.closest?.('.btn, .ico, .settings-toggle, .gap-comma');
  if (!b || stillness.matches) return;
  if (!b.isConnected) {
    const key = ['lock', 're', 'cat', 'comma'].find(k => b.dataset[k] != null);
    b = key && document.querySelector(`button[data-${key}="${CSS.escape(b.dataset[key])}"]`);
    if (!b) return;
  }
  b.animate([{ transform: 'translateY(1px)' }, { transform: 'translateY(1px)', offset: .35, easing: 'cubic-bezier(.2, .8, .2, 1)' }, { transform: 'none' }], 90);
}
document.addEventListener('click', press);

// Champs de l’en-tête : des zones de texte d’une ligne qui grandissent quand le texte passe à la ligne.
// Entrée valide (comme dans un champ simple) ; un saut de ligne collé devient une espace.
const headerFields = [...document.querySelectorAll('.name-field textarea')];
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !headerFields.includes(e.target) || e.isComposing) return;
  e.preventDefault(); e.target.dispatchEvent(new Event('change'));
});
document.addEventListener('input', e => {   // capture : avant les écouteurs de chaque champ
  const el = e.target;
  if (!headerFields.includes(el) || !/[\r\n]/.test(el.value)) return;
  const at = el.selectionStart;
  el.value = el.value.replace(/\r\n?|\n/g, ' ');
  el.setSelectionRange(at, at);
}, true);
// Sans field-sizing (Firefox, Safari anciens) : la hauteur suit le contenu à la main.
if (!CSS.supports('field-sizing', 'content')) {
  const fit = el => { el.style.height = 'auto'; el.style.height = el.scrollHeight + el.offsetHeight - el.clientHeight + 'px'; };
  const widths = new WeakMap();
  const ro = new ResizeObserver(entries => entries.forEach(({ target, contentRect: { width } }) => {
    if (widths.get(target) !== width) { widths.set(target, width); fit(target); }
  }));
  headerFields.forEach(el => { ro.observe(el); el.addEventListener('input', () => fit(el)); });
  headerFields.fit = () => headerFields.forEach(fit);
}
const nameInput = $('name'), nameHint = $('name-hint'), nameHintText = nameHint.textContent;
function setNameError(invalid) {
  if (invalid === nameInput.hasAttribute('aria-invalid')) return;
  if (invalid) nameInput.setAttribute('aria-invalid', 'true');
  else nameInput.removeAttribute('aria-invalid');
  nameHint.textContent = invalid ? T.tooManyLetters : nameHintText;
}
function syncNameField() {
  nameInput.value = segLabel();
  setNameError(false);
  headerFields.fit?.();
}
syncNameField();
const fresh = !S.slots.length || S.slots.map(s => s.l).join('') !== letters().join('');
buildSlots(true);
// Première visite (ou lettres changées) : des mots tirés au hasard, jamais deux fois le même exemple.
if (fresh || S.slots.every(s => !s.w)) shuffle();
render(); renderFavs();

nameInput.addEventListener('input', () => {
  const parsed = parseName(nameInput.value);
  setNameError(!parsed);
  if (!parsed) return;
  const { name, seg } = parsed;
  // le champ affiche « MAI L L E » : retirer les espaces défait les groupes
  if (name === S.name && JSON.stringify(seg) === JSON.stringify(S.seg || null)) return;
  remember(); S.name = name; S.seg = seg; S.active = 0; buildSlots(true); shuffle(); firstPage(); render();
});
nameInput.addEventListener('change', () => {
  if (!nameInput.hasAttribute('aria-invalid')) syncNameField();
});
$('shuffle').onclick = () => { remember(); shuffle(); render(); };
// Interrupteur ’ sur la ligne Section : propose ou cache les mots élidés (aucun en anglais)
$('elide').hidden = !LANG.ELIDE.length;
$('elide').title = T.elidedWords;
$('elide').setAttribute('aria-label', T.elidedWords);
$('elide').onclick = () => { S.elide = !S.elide; firstPage(); renderList(); saveState(); };
$('chunks').addEventListener('click', e => {
  const b = e.target.closest('[data-c]'); if (!b) return;
  chunkSel = b.dataset.c || null; firstPage(); renderList();
});
$('undo').onclick = () => { const h = hist.pop(); if (!h) return; Object.assign(S, JSON.parse(h)); syncNameField(); buildSlots(true); render(); };
// Retour sur le bouton lui-même : coche et libellé pendant un instant, annoncé par la zone d'état
const flashes = new WeakMap();
function flash(btn, label) {
  const use = btn.querySelector('use'), span = btn.querySelector('span');
  if (!flashes.has(btn)) flashes.set(btn, { href: use.getAttribute('href'), text: span?.textContent });
  const was = flashes.get(btn);
  clearTimeout(was.timer);
  use.setAttribute('href', '#icon-check'); if (span) span.textContent = label;
  btn.classList.add('done'); say(label);
  was.timer = setTimeout(() => { use.setAttribute('href', was.href); if (span) span.textContent = was.text; btn.classList.remove('done'); }, 1400);
}
function bumpCount() {
  const n = $('menu-n'); n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump');
}
$('keep').onclick = () => {
  const t = asText(parts());
  if (favs.some(f => f.t === t)) return flash($('keep'), T.alreadySaved);
  favs.unshift({ t, s: snap() }); store.set(LANG.favsKey, favs); renderFavs(); flash($('keep'), T.saved); bumpCount();
};
$('copy').onclick = () => copy(asText(parts()), $('copy'));
$('copyAll').onclick = () => copy(favs.map(f => f.t).join('\n'), $('copyAll'));
// La collection s'ouvre dans un tiroir, depuis le menu
const drawer = $('collection');
function showFavs(open) {
  if (open && !drawer.open) drawer.showModal();
  if (!open && drawer.open) drawer.close();
}
$('fav-open').onclick = () => { settings.hidePopover(); showFavs(true); };
$('guide-link').onclick = () => settings.hidePopover();
$('fav-close').onclick = () => showFavs(false);
drawer.addEventListener('click', e => { if (e.target === drawer) showFavs(false); });   // clic sur le fond
const FREQ_ENDS = [T.frequencyFrom, T.frequencyTo];
function renderFreq() {
  for (const b of $('freq-range').querySelectorAll('[data-freq]')) {
    const end = +b.dataset.freq, label = BANDS[S.freq[end]];
    b.querySelector('span').textContent = label;
    b.setAttribute('aria-label', T.frequencyIs(FREQ_ENDS[end], label));
  }
}
renderFreq();
// Choisir une borne au-delà de l'autre emmène l'autre avec elle : la tranche reste dans l'ordre.
function setFreq(end, v) {
  const f = [...S.freq];
  f[end] = v;
  if (f[0] > f[1]) f[1 - end] = v;
  if (f[0] === S.freq[0] && f[1] === S.freq[1]) return;
  S.freq = f;
  renderFreq(); firstPage(); renderList(); saveState();
}
$('freq-range').addEventListener('click', e => {
  const b = e.target.closest('[data-freq]');
  if (b) openLexiconOptions(b);
});
$('q').addEventListener('input', () => { firstPage(); renderList(); });
$('q').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  const typed = $('q').value.trim().toLowerCase(), sl = S.slots[S.active];
  if (!typed || !sl) return;
  const m = typed.match(/^(\p{L})['’](.+)$/u), el = m && LANG.ELIDE.includes(m[1]) ? m[1] : '', v = el ? m[2] : typed;
  const r = { b: base(v), el }, opts = chunkOptions(S.active, true);
  const c = chunkSel && Elide.fits(r.b, el, chunkSel) ? chunkSel : matchOf(r, opts);
  if (!c) return toast(T.mustStartWith(sl.l[0].toUpperCase()));
  $('q').value = '';
  if (Elide.parse(c).l !== sl.l) return resize(S.active, Elide.parse(c).l, v, '', el);
  remember(); sl.w = v; setElision(sl, el); sl.lock = true; sl.flip = 1; render();
});
const lexiconPopover = $('lexicon-popover');
let lexiconTrigger;
// Place du bouton au repos, même pendant son animation de clic : l'échelle garde le centre, on retire la translation
function restRect(el) {
  const r = el.getBoundingClientRect(), m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
  const x = r.left + r.width / 2 - m.e, y = r.top + r.height / 2 - m.f;
  return { right: x + el.offsetWidth / 2, top: y - el.offsetHeight / 2, bottom: y + el.offsetHeight / 2 };
}
function positionPopover(popover, trigger) {
  const r = restRect(trigger), w = popover.offsetWidth, h = popover.offsetHeight;
  const left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8));
  const below = r.bottom + 6, above = r.top - h - 6;
  const top = below + h <= innerHeight - 8 || above < 8 ? Math.min(below, innerHeight - h - 8) : above;
  popover.style.left = `${left}px`;
  popover.style.top = `${Math.max(8, top)}px`;
}
const settings = $('settings'), settingsToggle = $('settings-toggle');
function positionSettings() {
  if (!settings.matches(':popover-open')) return;
  const spaceBelow = innerHeight - restRect(settingsToggle).bottom - 14;
  settings.style.maxHeight = spaceBelow >= 46 ? `${spaceBelow}px` : '';
  positionPopover(settings, settingsToggle);
}
settings.addEventListener('beforetoggle', e => {
  const open = e.newState === 'open';
  settingsToggle.setAttribute('aria-expanded', open);
  if (open) settingsToggle.focus({ preventScroll: true });
});
settings.addEventListener('toggle', positionSettings);
$('settings-sources').addEventListener('toggle', positionSettings);
window.addEventListener('resize', positionSettings);
window.addEventListener('scroll', positionSettings, { passive: true });
// Langue : la page se recharge avec les mots de l'autre langue, puis rouvre le menu sur le bouton choisi
for (const b of $('settings-lang').querySelectorAll('[data-lang]')) {
  const on = b.dataset.lang === LANG.code;
  b.setAttribute('aria-pressed', on);
  b.onclick = () => { if (!on) LANG.switchTo(b.dataset.lang, S); };
}
try {
  if (sessionStorage.getItem('acredoporlen.settings')) {
    sessionStorage.removeItem('acredoporlen.settings');
    settings.showPopover();
    $('settings-lang').querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
  }
} catch {}

function openLexiconOptions(trigger) {
  if (lexiconPopover.matches(':popover-open')) {
    lexiconPopover.hidePopover();
    if (trigger === lexiconTrigger) return;
  }
  const sl = S.slots[S.active];
  const isPageSize = trigger.id === 'pageN', end = trigger.dataset.freq;
  // [valeur, libellé] de chaque choix
  const [title, options, selected] = isPageSize ? [T.wordsShown, pageSizes.map(n => [n, pageLabel(n)]), S.pageN]
    : end != null ? [FREQ_ENDS[end], BANDS.map((label, i) => [i, label]), S.freq[end]]
    : [T.linkBefore(sl.l.toUpperCase()), LIAS.map(lia => [lia, lia || T.linkNone, liaClash(sl, lia)]), sl.lia];
  $('lexicon-popover-title').textContent = title;
  $('lexicon-options').classList.toggle('liaison-options', trigger.dataset.lia != null);
  $('lexicon-options').classList.toggle('freq-options', end != null);
  $('lexicon-options').innerHTML = options.map(([value, label, off]) =>
    `<button type="button" class="btn small" value="${esc(value)}" aria-pressed="${value === selected}"${off ? ' disabled' : ''}>${esc(label)}</button>`).join('');
  lexiconTrigger = trigger;
  trigger.focus({ preventScroll: true });
  trigger.setAttribute('aria-expanded', 'true');
  lexiconPopover.showPopover();
  positionPopover(lexiconPopover, trigger);
  (lexiconPopover.querySelector('[aria-pressed="true"]') || $('lexicon-options').firstElementChild).focus();
}
$('pageN').onclick = e => openLexiconOptions(e.currentTarget);
lexiconPopover.addEventListener('beforetoggle', e => {
  if (e.newState === 'closed') lexiconTrigger.setAttribute('aria-expanded', 'false');
});
$('lexicon-options').addEventListener('click', e => {
  const option = e.target.closest('button');
  if (!option) return;
  const trigger = lexiconTrigger;
  lexiconPopover.hidePopover();
  trigger.focus({ preventScroll: true });
  if (option.getAttribute('aria-pressed') === 'true') return;
  if (trigger.dataset.freq != null) return setFreq(+trigger.dataset.freq, +option.value);
  if (trigger.id === 'pageN') { S.pageN = +option.value; firstPage(); }
  else { remember(); S.slots[+trigger.dataset.lia].lia = option.value; }
  render();
});
function moveOptionFocus(e) {
  if (!['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
  const options = [...e.currentTarget.children].filter(b => !b.disabled), index = options.indexOf(document.activeElement);
  const delta = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
  const next = e.key === 'Home' ? 0 : e.key === 'End' ? options.length - 1 : (index + delta + options.length) % options.length;
  e.preventDefault();
  options[next].focus();
}
$('lexicon-options').addEventListener('keydown', moveOptionFocus);
$('list-head').addEventListener('click', e => {
  const b = e.target.closest('[data-sort]'); if (!b) return;
  const [key, dir] = S.sort.split('-'), k = b.dataset.sort;
  S.sort = k === key ? k + (dir === 'asc' ? '-desc' : '-asc') : k + (k === 'alpha' ? '-asc' : '-desc');
  firstPage(); render();
  $('list-head').querySelector(`[data-sort="${k}"]`)?.focus({ preventScroll: true });
});
// Le trait entre la liste et les commandes replie ou rouvre la colonne
$('tools-toggle').onclick = () => { S.tools = !S.tools; renderList(); saveState(); };
// Mélanger la liste : un ordre au hasard, pour voir d'un coup des mots de toutes les fréquences ; un autre clic remélange
$('mix').onclick = () => {
  mixRound++; S.sort = 'mix';
  firstPage(); render();
};
$('more').onclick = () => {
  const firstNewRow = shown;
  shown += step();
  renderList();
  $('list').children[firstNewRow]?.querySelector('button').focus();
};
$('cls').addEventListener('click', e => {
  const b = e.target.closest('[data-f]'); if (!b) return;
  const sl = S.slots[S.active];
  listCat = sl && b.dataset.f === sl.cat ? null : b.dataset.f; firstPage(); renderList();
});
function slotClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.lock != null) { const sl = S.slots[+d.lock]; sl.lock = !sl.lock; render(); }
  else if (d.re != null) { remember(); shuffle(+d.re); render(); }
  else if (d.comma != null) { remember(); const sl = S.slots[+d.comma]; sl.comma = !sl.comma; render(); }
  else if (d.lia != null) openLexiconOptions(b);
  else if (d.cat != null && d.cat !== S.slots[S.active].cat) {
    remember();
    S.slots[S.active].cat = d.cat; listCat = null;   // la section choisie reste
    if (!S.slots[S.active].lock) shuffle(S.active);
    firstPage(); render();
  }
  else if (d.sel != null) { S.active = +d.sel; firstPage(); listCat = null; chunkSel = slotKey(S.slots[S.active]); $('q').value = ''; render(); openSheet(true); }
}
$('stick').addEventListener('click', slotClick);
$('letter-tools').addEventListener('click', slotClick);
$('list').addEventListener('click', e => {
  const b = e.target.closest('tr[data-w]'); if (!b) return;
  b.querySelector('button').focus({ preventScroll: true });
  const sl = S.slots[S.active], fc = curFilter(), { l, el } = Elide.parse(b.dataset.c);
  if (l && l !== sl.l) return resize(S.active, l, b.dataset.w, fc, el);
  remember();
  if (/^(NOM|ADJ|VER|ADV)$/.test(fc)) sl.cat = fc;
  sl.w = b.dataset.w; setElision(sl, el); sl.lock = true; sl.flip = 1; render();   // la section et le filtre restent tels quels
});
$('favs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.load != null) {
    const f = favs[+d.load]; if (!f.s) return;
    remember();
    const { name, seg, slots } = JSON.parse(f.s);
    S.name = name;
    S.slots = slots;
    S.seg = seg || (slots.some(sl => sl.l.length > 1) ? slots.map(sl => sl.l.length) : null);
    S.active = 0;
    buildSlots(true);
    syncNameField(); render(); showFavs(false); setView('composer'); $('shuffle').focus();
  }
  if (d.fcopy != null) copy(favs[+d.fcopy].t, b);
  if (d.fdel != null) { favs.splice(+d.fdel, 1); store.set(LANG.favsKey, favs); renderFavs(); }
});
document.addEventListener('keydown', e => {
  const tag = e.target.tagName;
  const sons = S.view === 'sons';
  if (S.view === 'abreger') return;   // rien à mélanger ni à annuler ici
  if (e.key === ' ' && !/^(INPUT|SELECT|TEXTAREA|BUTTON|A)$/.test(tag) && !e.target.closest('[role="button"], [popover], dialog')) {
    const b = sons ? $('sons-redraw') : $('shuffle');
    if (!b.disabled && (sons || S.slots.length)) { e.preventDefault(); b.click(); }
  }
  if (!sons && (e.ctrlKey || e.metaKey) && e.key === 'z' && !/INPUT|TEXTAREA/.test(tag)) { e.preventDefault(); $('undo').click(); }
});
window.addEventListener('hashchange', () => {
  const v = nameFromHash();
  if (v && location.hash.slice(1) !== hashText()) { S.name = v.name; S.seg = v.seg; syncNameField(); buildSlots(true); shuffle(); render(); }
});
document.addEventListener('click', e => {
  const link = e.target.closest('a[href^="#section-"]');
  if (!link || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const section = $(link.hash.slice(1));
  if (!section) return;
  e.preventDefault();
  setView(link.dataset.view || viewOf(link.hash) || 'composer');
  section.focus({ preventScroll: true });
  scrollTo(0, 0);
});
if (!W.length) $('phrase').textContent = T.loadFailed;
// ---- Sonorités : des acronymes qui se prononcent comme un mot ----
// Prononciations (2,7 Mo) : chargées seulement quand Sonorités sert, pas pour la composition.
// En cas d'échec, Voice.toPhonemes retombe sur les règles de lecture.
let PHON = null, phonLoading = false;
function loadPhon() {
  if (PHON || phonLoading) return;
  phonLoading = true;
  const script = document.createElement('script');
  script.src = LANG.phon;
  script.onload = script.onerror = () => { PHON = window.PHON || {}; phonLoading = false; renderSounds(); if (S.view === 'abreger') renderAbr(); };
  document.head.append(script);
}
S.snd = { q: '', need: [''], start: false, ...(S.snd || {}) };
if (!Array.isArray(S.snd.need)) S.snd.need = String(S.snd.need || '').split(',').map(w => w.trim());
if (!S.snd.need.length) S.snd.need = [''];
const NEED_MAX = 6;
const SND_ROWS = 5, SND_GROUPS = 6;
let sndShown = {}, sndGroups = SND_GROUPS;
const needWords = () => S.snd.need.map(w => w.trim()).filter(Boolean);
// Une graphie avec ses morceaux et sa facilité : le nombre de mots de sa lettre la moins fournie
function soundRow(core, tails, need, original) {
  const placed = Voice.placeRequired(core, need, S.snd.start);
  if (!placed) return null;
  const chunks = Voice.chunks(core, placed);
  let ease = Infinity;
  chunks.forEach(c => { if (!c.word) ease = Math.min(ease, fitCount(c.l, slotDefaults.cat)); });
  // une lettre muette finale doit aussi avoir des mots
  tails = tails.filter(t => !t || fitCount(t, slotDefaults.cat) > 0);
  if (!ease || !tails.length) return null;
  return { core, tails, ease, chunks, placed, original: !!original };
}
function soundResults() {
  const q = S.snd.q.trim(), need = needWords();
  if (!q) return { phon: '', original: null, groups: [], need };
  const phon = Voice.toPhonemes(q, PHON), orig = Voice.original(q), gen = Voice.spellings(phon);
  const same = gen.find(r => r.core === orig);
  // l'orthographe d'origine reste telle quelle, même si nos règles la lisent autrement (ROCKET en français)
  const original = orig ? soundRow(orig, [...new Set(['', ...(same ? same.tails : [])])], need, true) : null;
  const rows = gen.filter(r => r.core !== orig)
    .map(r => soundRow(r.core, r.tails.filter(t => r.core + t !== orig), need)).filter(Boolean);
  return { phon, original, groups: Voice.rankGroups(rows, orig?.[0] || rows[0]?.core[0]), need };
}
// Une ligne de la liste : la graphie, ses lettres muettes possibles, sa facilité
function soundRowHtml(r) {
  const sel = S.snd.sel, ease = r.ease === Infinity ? '—' : num(r.ease);
  const tails = r.tails.filter(Boolean).map(t => {
    const sp = r.core + t;
    return `<button type="button" class="chip" data-pick="${esc(sp)}" aria-pressed="${sel === sp}" title="${esc(T.silent(sp.toUpperCase(), t.toUpperCase()))}">+${esc(t.toUpperCase())}</button>`;
  }).join('');
  const on = sel === r.core || r.tails.some(t => t && sel === r.core + t);
  return `<div class="snd${r.original ? ' orig' : ''}${on ? ' on' : ''}">
    <button type="button" class="snd-pick" data-pick="${esc(r.core)}" aria-pressed="${sel === r.core}"${r.tails.includes('') ? '' : ' disabled'}><span class="snd-w">${esc(r.core.toUpperCase())}</span>${r.original ? `<span class="snd-badge">${T.originalSpelling}</span>` : ''}</button>
    <span class="fq" title="${T.ease}">${ease}</span>
    ${tails ? `<span class="snd-tails">${tails}</span>` : ''}
  </div>`;
}
const firstSp = r => r.tails.includes('') ? r.core : r.core + r.tails.find(Boolean);
let sndLetter = null;   // filtre « Commence par » : null = toutes les lettres
function renderSounds() {
  if (S.view === 'sons') loadPhon();
  const q = S.snd.q.trim();
  $('sons-start').setAttribute('aria-pressed', S.snd.start);
  const keepListFocus = fn => {
    const focused = $('sons-list').contains(document.activeElement) ? document.activeElement.dataset : null;
    fn();
    const [k, v] = focused ? Object.entries(focused)[0] || [] : [];
    if (k) $('sons-list').querySelector(`[data-${k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}="${CSS.escape(v)}"]`)?.focus({ preventScroll: true });
  };
  if (!PHON || !q) {
    spRows.clear();
    const msg = q ? T.loadingSounds : T.soundPrompt;
    $('sons-ipa').textContent = '';   // l’aide est dans le champ vide
    $('sons-meta').textContent = T.soundIntro;
    $('sons-list').innerHTML = `<p class="empty">${esc(msg)}</p>`;
    $('sons-letters-group').hidden = true;
    return renderStage(msg);
  }
  const res = soundResults();
  spRows.clear();
  const all = [res.original, ...res.groups.flatMap(g => g.rows)].filter(Boolean);
  for (const r of all) for (const t of r.tails) spRows.set(r.core + t, r);
  for (const sp of explore.keys()) if (!spRows.has(sp)) explore.delete(sp);
  if (!spRows.has(S.snd.sel)) S.snd.sel = all.length ? firstSp(all[0]) : '';
  if (sndLetter && !res.groups.some(g => g.letter === sndLetter)) sndLetter = null;
  $('sons-ipa').textContent = res.phon ? T.pronounced(Voice.ipa(res.phon)) : '';
  const total = all.length;
  $('sons-meta').textContent = T.acronymsFor(total, num(total), T.quote(q));
  // Commence par : toutes, ou une seule lettre
  $('sons-letters-group').hidden = res.groups.length < 2;
  keepFocus($('sons-letters'), () => {
    $('sons-letters').innerHTML = `<button type="button" class="chip" data-sl="" aria-pressed="${!sndLetter}">${T.all}<span>${num(total)}</span></button>`
      + res.groups.map(g => `<button type="button" class="chip" data-sl="${esc(g.letter)}" aria-pressed="${g.letter === sndLetter}">${esc(g.letter.toUpperCase())}<span>${num(g.rows.length)}</span></button>`).join('');
  });
  let html, empty = '';
  if (!total) {
    const fitsAlone = res.need.length && (() => { const keep = S.snd.need; S.snd.need = []; const r = soundResults(); S.snd.need = keep; return r.original || r.groups.length; })();
    const need = fitsAlone ? res.need.map(T.quote).join(', ') : '';
    empty = need
      ? (S.snd.start ? T.cannotStartWith : T.cannotContain)(T.quote(q), need)
      : T.noSound(T.quote(q));
    html = `<p class="empty">${esc(empty)}</p>`;
  } else {
    const groups = sndLetter ? res.groups.filter(g => g.letter === sndLetter) : res.groups.slice(0, sndGroups);
    const showOrig = res.original && (!sndLetter || res.original.core[0] === sndLetter);
    html = `<div class="snd-thead" aria-hidden="true"><span>${T.spelling}</span><span>${T.words}</span></div>`
      + (showOrig ? `<div class="snd-group">${soundRowHtml(res.original)}</div>` : '')
      + groups.map(g => {
        const n = sndShown[g.letter] || (sndLetter ? SND_ROWS * 4 : SND_ROWS);
        return `<div class="snd-group">
          ${g.rows.slice(0, n).map(soundRowHtml).join('')}
          ${g.rows.length > n ? `<button class="btn more" type="button" data-gmore="${esc(g.letter)}">${sndLetter ? T.showMore : esc(T.moreIn(g.letter.toUpperCase()))}${icon('arrow')}</button>` : ''}
        </div>`;
      }).join('')
      + (!sndLetter && res.groups.length > sndGroups ? `<button class="btn more" type="button" data-groups="1">${T.otherLetters}${icon('arrow')}</button>` : '');
  }
  keepListFocus(() => { $('sons-list').innerHTML = html; });
  renderStage(empty);
}
// ---- La graphie choisie, sur l'établi : lettres, exemples, mots par lettre ----
// sp (graphie) -> { slots, samples, last : exemple choisi, letter : lettre ouverte, shown : mots affichés }
const explore = new Map(), spRows = new Map();
const SAMPLES = 3, segOf = sl => sl.some(s => s.l.length > 1) ? sl.map(s => s.l.length) : null;
const sampleState = (sp, slots) => ({ name: sp.toUpperCase(), seg: segOf(slots), slots });
function exploreSlots(chunks) {
  return chunks.map(c => ({ l: c.l, w: c.word ? c.word.toLowerCase() : '', lock: !!c.word, req: !!c.word, pl: false, ...slotDefaults }));
}
function drawSample(sp, slots) {
  const copy = slots.map(s => ({ ...s }));
  withSlots(sampleState(sp, copy), () => shuffle());
  copy.forEach(s => delete s.flip);
  return copy;
}
function openRow(sp) {
  const r = spRows.get(sp); if (!r) return null;
  const slots = exploreSlots(sp === r.core ? r.chunks : [...r.chunks, { l: sp.slice(r.core.length) }]);
  const o = { slots, samples: Array.from({ length: SAMPLES }, () => drawSample(sp, slots)), last: 0, letter: null, shown: 12 };
  explore.set(sp, o);
  return o;
}
const current = () => {
  const sp = S.snd.sel;
  if (!PHON || !S.snd.q.trim() || !spRows.has(sp)) return {};
  return { sp, o: explore.get(sp) || openRow(sp) };
};
const sampleText = (sp, sm) => withSlots(sampleState(sp, sm), () => asText(parts()));
const sonsReadout = $('sons-readout-name'), sonsPreview = sonsReadout.closest('.preview');
function fitSonsReadout() {
  if (!sonsReadout.clientWidth) return;
  sonsReadout.style.removeProperty('font-size');
  const max = Math.floor(parseFloat(getComputedStyle(sonsReadout).fontSize));
  fitText(sonsReadout, 24, max, () => sonsReadout.scrollWidth <= sonsReadout.clientWidth);
}
new ResizeObserver(() => requestAnimationFrame(fitSonsReadout)).observe(sonsPreview);
function renderStage(emptyText) {
  if (emptyText !== undefined) stageEmpty = emptyText;
  const { sp, o } = current(), stick = $('sons-stick');
  for (const id of ['sons-redraw', 'sons-keep', 'sons-copy', 'sons-open']) $(id).disabled = !o;
  $('sons-readout').hidden = $('sons-samples').hidden = !o;
  $('sons-empty').hidden = !!o;
  $('sons-words').hidden = !o || o.letter == null;
  const spec = o ? (o.letter != null ? o.slots[o.letter].l : sp[0]) : (base(S.snd.q.trim())[0] || 's');
  $('sons-specimen-upper').textContent = spec.toUpperCase();
  $('sons-specimen-lower').textContent = spec;
  $('sons-specimen').dataset.len = Math.min(spec.length, 4);
  if (!o) {
    // Rien de tapé, ou les sons encore en route : le squelette ; sinon le message (aucun résultat, erreur)
    const skeleton = stageEmpty === T.soundPrompt || stageEmpty === T.loadingSounds;
    stick.innerHTML = skeleton ? emptyGrid(stick) : '';
    $('sons-empty').innerHTML = skeleton ? skeletonPhrase(stageEmpty) : esc(stageEmpty || '');
    return;
  }
  const cur = o.samples[o.last], skeletons = fitGrid(stick, o.slots.length);
  const words = withSlots(sampleState(sp, cur), () => cur.map((s, i) => s.w ? cap(form(i)) : ''));
  keepFocus(stick, () => {
    stick.innerHTML = o.slots.map((s, i) => {
      const L = esc(s.l.toUpperCase()), act = o.letter === i, w = words[i];
      const lock = s.req
        ? `<button type="button" class="ico" aria-pressed="true" disabled title="${T.required}" aria-label="${T.requiredNumber(i + 1)}">${icon('lock')}</button>`
        : `<button type="button" class="ico" data-slock="${i}" aria-pressed="${s.lock}" title="${s.lock ? T.unlock : T.lockInAll}" aria-label="${T.lockNumber(i + 1)}">${icon(s.lock ? 'lock' : 'open')}</button>`;
      return `<div class="blk${act ? ' act' : ''}${s.lock ? ' locked' : ''}" data-i="${i}">
      <button type="button" class="pick" data-sletter="${i}" aria-pressed="${act}" aria-label="${esc((act ? T.closeWordsFor : T.wordsFor)(s.l.toUpperCase(), i + 1, w))}"${act ? ` title="${T.closeWords}"` : ''}><span class="pad-index" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><span class="big${s.l.length > 1 ? ' s' + Math.min(s.l.length, 4) : ''}" style="--segment-length:${s.l.length}">${L}</span><span class="wd">${w ? esc(w) : `<span class="tags">${T.noWord}</span>`}</span></button>
      <span class="tile-tools">${lock}<button type="button" class="ico" data-sre="${i}" title="${T.otherWord}" aria-label="${T.otherWordFor(i + 1)}"${s.req ? ' disabled' : ''}>${icon('refresh')}</button></span>
    </div>`;
    }).join('') + skeletons;
  });
  const name = o.slots.map(s => s.l.toUpperCase()).join(o.slots.some(s => s.l.length > 1) ? ' ' : '');
  if (sonsReadout.textContent !== name) { sonsReadout.textContent = name; requestAnimationFrame(fitSonsReadout); }
  $('sons-readout-index').innerHTML = o.slots.map((_, i) => i === o.letter ? '<i class="selected"></i>' : '<i></i>').join('');
  keepFocus($('sons-samples'), () => {
    $('sons-samples').innerHTML = o.samples.map((sm, j) => `<li><button type="button" class="snd-sample" data-spick="${j}" aria-pressed="${j === o.last}" title="${T.pickExample}"><span class="snd-phrase">${withSlots(sampleState(sp, sm), () => asHtml(parts()))}</span></button></li>`).join('');
  });
  if (o.letter == null) { $('sons-words').innerHTML = ''; return; }
  const s = o.slots[o.letter], all = candidatesFor(s.l, s.cat), on = cur[o.letter].w;
  keepFocus($('sons-words'), () => {
    $('sons-words').innerHTML = `<table class="word-table" aria-label="${esc(T.wordsTable(s.l.toUpperCase()))}">
        <thead><tr><th scope="col">${T.word}</th><th scope="col">${T.wordClass}</th><th scope="col">${T.frequency}</th></tr></thead>
        <tbody>${all.slice(0, o.shown).map(r => `<tr${r[0] === on ? ' class="on"' : ''} data-sword="${esc(r[0])}"><td><button type="button" class="w" aria-pressed="${r[0] === on}">${markW(r, s.l.length)}</button></td><td class="tags">${tagsText(r)}</td><td class="fq">${freqHtml(r[2])}</td></tr>`).join('')}</tbody>
      </table>
      ${all.length ? '' : `<p class="empty">${T.noneFound}</p>`}
      ${all.length > o.shown ? `<button class="btn more" type="button" data-swmore="1">${T.showMore}${icon('arrow')}</button>` : ''}`;
  });
}
// Un mot choisi pour une lettre : fixé dans les trois exemples, sans doublon ailleurs
function pinWord(sp, o, i, w) {
  for (const sl of [o.slots, ...o.samples]) Object.assign(sl[i], { w, lock: true });
  o.samples.forEach(sm => sm.forEach((x, k) => {
    if (k !== i && x.w === w && !x.lock) { withSlots(sampleState(sp, sm), () => shuffle(k)); delete x.flip; }
  }));
}
const unpin = (o, i) => { for (const sl of [o.slots, ...o.samples]) sl[i].lock = false; };
function openInComposer(sp) {
  const o = explore.get(sp); if (!o) return;
  loadComposer(sp.toUpperCase(), o.samples[o.last].map(s => { const c = { ...s }; delete c.req; return c; }));
}
function loadComposer(name, slots) {
  remember();
  S.name = name; S.slots = slots;
  S.active = 0; syncSeg(); listCat = null; shown = step();
  syncNameField();
  history.replaceState(null, '', '#' + hashText());
  render();
  setView('composer');
  $('section-composer').focus({ preventScroll: true });
  scrollTo(0, 0);
}
$('sons-stage').addEventListener('click', e => {
  const t = e.target.closest('tr[data-sword]') || e.target.closest('button'); if (!t || t.disabled) return;
  const { sp, o } = current(); if (!o) return;
  const d = t.dataset, cur = o.samples[o.last];
  if (d.sletter != null) { o.letter = o.letter === +d.sletter ? null : +d.sletter; o.shown = 12; }
  else if (d.slock != null) { const i = +d.slock; if (o.slots[i].lock) unpin(o, i); else pinWord(sp, o, i, cur[i].w); }
  else if (d.sre != null) {
    const i = +d.sre;
    unpin(o, i);
    withSlots(sampleState(sp, cur), () => shuffle(i)); delete cur[i].flip;
  }
  else if (d.sword != null) { t.querySelector('button')?.focus({ preventScroll: true }); pinWord(sp, o, o.letter, d.sword); }
  else if (d.swmore) o.shown += 12;
  else if (d.spick != null) o.last = +d.spick;
  else return;
  renderStage();
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || S.view !== 'sons' || $('collection').open || document.querySelector(':popover-open')) return;
  const { o } = current(); if (!o || o.letter == null) return;
  const i = o.letter; o.letter = null; renderStage();
  $('sons-stick').querySelector(`[data-sletter="${i}"]`)?.focus({ preventScroll: true });
});
$('sons-redraw').onclick = () => {
  const { sp, o } = current(); if (!o) return;
  o.samples = o.samples.map(() => drawSample(sp, o.slots));
  renderStage();
};
$('sons-keep').onclick = () => {
  const { sp, o } = current(); if (!o) return;
  const sm = o.samples[o.last], t = sampleText(sp, sm);
  if (favs.some(x => x.t === t)) return flash($('sons-keep'), T.alreadySaved);
  favs.unshift({ t, s: withSlots(sampleState(sp, sm), snap) }); store.set(LANG.favsKey, favs); renderFavs(); flash($('sons-keep'), T.saved); bumpCount();
};
$('sons-copy').onclick = () => { const { sp, o } = current(); if (o) copy(sampleText(sp, o.samples[o.last]), $('sons-copy')); };
$('sons-open').onclick = () => { const { sp } = current(); if (sp) openInComposer(sp); };

$('sons-q').value = S.snd.q;
$('sons-q').placeholder = T.soundHint;   // l’aide, dans le champ vide
// Un champ par mot exigé ; toujours au moins un
function renderNeed(focus) {
  const n = S.snd.need.length;
  $('sons-need').innerHTML = S.snd.need.map((w, i) => `<div class="sons-need-row">
    <input data-need="${i}" value="${esc(w)}" maxlength="40" autocomplete="off" spellcheck="false" placeholder="${i ? '' : T.requiredExample}" aria-label="${T.requiredNumber(i + 1)}">
    ${n > 1 || w ? `<button type="button" class="ico" data-needdel="${i}" title="${T.remove}" aria-label="${T.removeRequired(i + 1)}">${icon('close')}</button>` : ''}
  </div>`).join('');
  $('sons-add').hidden = n >= NEED_MAX;
  if (focus != null) $('sons-need').querySelector(`[data-need="${focus}"]`)?.focus();
}
renderNeed();
const resetSounds = () => { sndShown = {}; sndGroups = SND_GROUPS; sndLetter = null; explore.clear(); };
let sndTimer;
const sndInput = () => {
  clearTimeout(sndTimer);
  sndTimer = setTimeout(() => {
    S.snd.q = $('sons-q').value;
    S.snd.need = [...$('sons-need').querySelectorAll('[data-need]')].map(el => el.value);
    resetSounds();
    saveState(); renderSounds();
  }, 150);
};
$('sons-q').addEventListener('input', sndInput);
$('sons-need').addEventListener('input', sndInput);
const needChanged = focus => { clearTimeout(sndTimer); resetSounds(); renderNeed(focus); saveState(); renderSounds(); };
$('sons-add').onclick = () => {
  S.snd.need = [...$('sons-need').querySelectorAll('[data-need]')].map(el => el.value);
  if (S.snd.need.length >= NEED_MAX) return;
  S.snd.need.push(''); needChanged(S.snd.need.length - 1);
};
$('sons-need').addEventListener('click', e => {
  const b = e.target.closest('[data-needdel]'); if (!b) return;
  S.snd.need = [...$('sons-need').querySelectorAll('[data-need]')].map(el => el.value);
  S.snd.need.splice(+b.dataset.needdel, 1);
  if (!S.snd.need.length) S.snd.need = [''];
  needChanged(Math.min(+b.dataset.needdel, S.snd.need.length - 1));
});
$('sons-need').addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.dataset.need != null) { e.preventDefault(); $('sons-add').click(); }
});
$('sons-start').onclick = () => { S.snd.start = !S.snd.start; explore.clear(); saveState(); renderSounds(); };
$('sons-letters').addEventListener('click', e => {
  const b = e.target.closest('[data-sl]'); if (!b) return;
  sndLetter = b.dataset.sl || null; sndShown = {};
  $('sons-list').scrollTop = 0;
  renderSounds();
});
$('sons-list').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.gmore) { sndShown[d.gmore] = (sndShown[d.gmore] || (sndLetter ? SND_ROWS * 4 : SND_ROWS)) + 10; renderSounds(); }
  else if (d.groups) { sndGroups += SND_GROUPS; renderSounds(); }
  else if (d.pick) {
    S.snd.sel = d.pick; saveState(); renderSounds();
    if (narrow.matches) $('sons-stage').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
});
renderSounds();

// ---- Abréger : des acronymes tirés d'un nom complet ----
S.abr = { q: '', start: true, end: true, show: 'all', sel: '', pageN: pageSize, ...(S.abr || {}) };   // sel : l'acronyme choisi, vide = le premier
if (!pageSizes.includes(S.abr.pageN)) S.abr.pageN = pageSize;   // pageN : acronymes affichés par groupe, 0 = tous
const abrStep = () => S.abr.pageN || Infinity;
const ABR_SHOW = [['all', T.shortenAll], ['real', T.shortenReal], ['new', T.shortenNew]];
if (!ABR_SHOW.some(([v]) => v === S.abr.show)) S.abr.show = 'all';
const abrName = $('abr-readout-name'), abrPhrase = $('abr-phrase');
let abrShown, abrLex = null, abrLexPhon, abrNow = null;
// Mélanger : un rang tiré au sort pour chaque acronyme, jusqu'au prochain clic ; vide = l'ordre habituel
let abrMix = null;
function abrFirstPage() { abrShown = { real: abrStep(), new: abrStep() }; $('abr-list').scrollTop = 0; }
abrFirstPage();
// Le dictionnaire d'Abréger se prépare à la première recherche, puis une fois les formes de phon.js arrivées
function abrLexicon() {
  if (!abrLex || abrLexPhon !== PHON) { abrLex = Shorten.lexicon(W, PHON, LANG.code); abrLexPhon = PHON; }
  return abrLex;
}
const abrNameHtml = r => (r.pre ? `<span class="extra">${esc(r.pre)}</span>` : '') + esc(r.core.toUpperCase()) + (r.post ? `<span class="extra">${esc(r.post)}</span>` : '');
function abrRowHtml(r, type, on) {
  return `<div class="snd${on ? ' on' : ''}">
    <button type="button" class="snd-pick" data-abr="${esc(r.name)}" aria-pressed="${on}"><span class="snd-w">${abrNameHtml(r)}</span></button>
    <span class="fq">${type}</span>
  </div>`;
}
function renderAbr() {
  loadPhon();
  const text = S.abr.q.trim().replace(/\s+/g, ' '), tokens = Shorten.parse(text, LANG.code), status = Shorten.status(tokens);
  const found = Shorten.cuts(tokens), ok = status === 'ok';
  const groups = ok
    ? { real: Shorten.realWords(found, abrLexicon(), S.abr), new: Shorten.invented(found, abrLexicon(), tokens) }
    : { real: [], new: [] };
  // L'acronyme choisi reste sur la scène, même si la recherche ou le mélange le sortent de la liste
  const inShow = g => S.abr.show === 'all' || S.abr.show === g;
  const ranked = ['real', 'new'].filter(inShow).flatMap(g => groups[g]);
  const chosen = S.abr.sel && (ranked.find(r => r.name === S.abr.sel)
    || (inShow('new') && [Shorten.named(found, abrLexicon(), S.abr.sel)].find(r => r?.name === S.abr.sel)));
  // La recherche et le mélange ne changent que la liste
  const find = $('abr-find').value, any = groups.real.length + groups.new.length > 0;
  for (const g of ['real', 'new']) {
    groups[g] = g === 'new' && ok ? Shorten.searchInvented(groups[g], found, abrLexicon(), find) : Shorten.search(groups[g], find);
    if (abrMix) groups[g] = [...groups[g]].sort((a, b) => abrMixKey(a) - abrMixKey(b));
  }
  const n = { real: groups.real.length, new: groups.new.length }; n.all = n.real + n.new;
  const visible = ['real', 'new'].filter(g => inShow(g) && n[g]);
  const total = visible.reduce((t, g) => t + n[g], 0);
  const sel = chosen || ranked[0];
  let empty = '';
  if (status === 'empty') empty = T.shortenPrompt;
  else if (status === 'short') empty = T.addWord;
  else if (status === 'long') empty = T.cutWords;
  else if (!total && Shorten.base(find)) empty = (!n.all ? T.noMatch : S.abr.show === 'real' ? T.noReal : T.noInvented)(T.quote(find.trim()));
  else if (!total) empty = (S.abr.show === 'real' ? T.noReal : T.noInvented)(T.quote(text));   // « Tout » a toujours les initiales
  $('abr-find').disabled = $('abr-mix').disabled = !any;
  { const t = abrMix ? T.shuffleAgain : T.shuffleList; $('abr-mix').title = t; $('abr-mix').setAttribute('aria-label', t); }
  $('abr-pageN').querySelector('span').textContent = S.abr.pageN ? num(S.abr.pageN) : T.pageAll;
  $('abr-pageN').setAttribute('aria-label', S.abr.pageN ? T.show(T.acronyms(S.abr.pageN, num(S.abr.pageN))) : T.showAllAcronyms);
  // Sous le champ : seulement l'erreur (lue une fois, pas à chaque frappe)
  { const hint = status === 'long' ? T.tooManyWords : ''; if ($('abr-hint').textContent !== hint) $('abr-hint').textContent = hint; }
  if (status === 'long') $('abr-q').setAttribute('aria-invalid', 'true'); else $('abr-q').removeAttribute('aria-invalid');
  $('abr-meta').textContent = ok ? T.acronyms(total, num(total)) : T.shortenIntro;
  for (const b of $('abr-extra').children) b.setAttribute('aria-pressed', !!S.abr[b.dataset.side]);
  $('abr-show-group').hidden = !ok;
  keepFocus($('abr-show'), () => {
    $('abr-show').innerHTML = ABR_SHOW.map(([v, label]) => `<button type="button" class="chip" data-show="${v}" aria-pressed="${v === S.abr.show}">${label}<span>${num(n[v])}</span></button>`).join('');
  });
  keepFocus($('abr-list'), () => {
    $('abr-list').innerHTML = total
      ? `<div class="snd-thead" aria-hidden="true"><span>${T.acronym}</span><span>${T.type}</span></div>` + visible.map(g => `<div class="snd-group">
          ${groups[g].slice(0, abrShown[g]).map(r => abrRowHtml(r, g === 'real' ? T.real : T.invented, r.name === sel?.name)).join('')}
          ${n[g] > abrShown[g] ? `<button class="btn more" type="button" data-abrmore="${g}">${g === 'real' ? T.moreReal : T.moreInvented}${icon('arrow')}</button>` : ''}
        </div>`).join('')
      : `<p class="empty">${esc(empty)}</p>`;
  });
  abrNow = sel ? { r: sel, text, tokens } : null;
  renderAbrStage(sel ? '' : empty);
}
function abrMixKey(r) {
  if (!abrMix.has(r.name)) abrMix.set(r.name, Math.random());
  return abrMix.get(r.name);
}
function renderAbrStage(empty) {
  const stick = $('abr-stick'), now = abrNow;
  for (const id of ['abr-keep', 'abr-copy', 'abr-open']) $(id).disabled = !now;
  $('abr-readout').hidden = abrPhrase.hidden = !now;
  $('abr-empty').hidden = !!now;
  const skeleton = !now && empty === T.shortenPrompt;   // rien de tapé : le squelette ; sinon le message
  $('abr-empty').innerHTML = now ? '' : skeleton ? skeletonPhrase(empty) : esc(empty);
  const spec = now ? now.r.core[0] : 'a';
  $('abr-specimen-upper').textContent = spec.toUpperCase();
  $('abr-specimen-lower').textContent = spec;
  if (!now) { stick.innerHTML = skeleton ? emptyGrid(stick) : ''; return; }
  const used = Shorten.slots(now.tokens, now.r.cut), skeletons = fitGrid(stick, used.length);
  stick.innerHTML = used.map((s, i) => `<div class="blk" role="listitem"><div class="pick"><span class="pad-index" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><span class="big${s.l.length > 1 ? ' s' + Math.min(s.l.length, 4) : ''}" style="--segment-length:${s.l.length}">${esc(s.l.toUpperCase())}</span><span class="wd">${esc(cap(s.w))}</span></div></div>`).join('')
    + skeletons;
  abrName.innerHTML = abrNameHtml(now.r);
  abrPhrase.innerHTML = Shorten.mark(now.text, now.tokens, now.r.cut).map(p => p.on ? `<b>${esc(p.t)}</b>` : esc(p.t)).join('');
  fitPreview(abrName, abrPhrase);
}
new ResizeObserver(() => requestAnimationFrame(() => { if (abrNow) fitPreview(abrName, abrPhrase); })).observe(abrName.closest('.preview'));
const abrText = ({ r, text, tokens }) => T.nameAndPhrase(r.name, Shorten.mark(text, tokens, r.cut).map(p => p.t).join(''));
// La découpe choisie, en segments bloqués pour Composer (qui n'a pas de lettres en plus)
function abrState({ r, tokens }) {
  const slots = Shorten.slots(tokens, r.cut).map(s => ({ ...slotDefaults, ...s, lock: true, pl: false }));
  const state = { name: r.core.toUpperCase(), seg: segOf(slots), slots };
  // Composer accorde les adjectifs avec le premier nom : on garde le mot tel qu'il a été tapé
  withSlots(state, () => slots.forEach((s, i) => { if (form(i) !== s.w) s.cat = 'NOM'; }));
  return state;
}
$('abr-q').value = S.abr.q;
let abrTimer;
$('abr-q').addEventListener('input', () => {
  clearTimeout(abrTimer);
  abrTimer = setTimeout(() => {
    S.abr.q = $('abr-q').value; S.abr.sel = '';
    $('abr-find').value = ''; abrMix = null;   // un nouveau nom : la liste revient entière et dans l'ordre habituel
    abrFirstPage();
    saveState(); renderAbr();
  }, 150);
});
$('abr-find').addEventListener('input', () => { abrFirstPage(); renderAbr(); });
// Mélanger la liste : un ordre au hasard ; un autre clic remélange
$('abr-mix').onclick = () => { abrMix = new Map(); abrFirstPage(); renderAbr(); };
// Nombre d'acronymes affichés : le même choix que dans le lexique de Composer
const abrPopover = $('abr-popover');
$('abr-pageN').onclick = e => {
  const trigger = e.currentTarget;
  if (abrPopover.matches(':popover-open')) return abrPopover.hidePopover();
  $('abr-options').innerHTML = pageSizes.map(v =>
    `<button type="button" class="btn small" value="${v}" aria-pressed="${v === S.abr.pageN}">${esc(v ? num(v) : T.allAcronyms)}</button>`).join('');   // le titre du menu dit déjà « acronymes »
  trigger.setAttribute('aria-expanded', 'true');
  abrPopover.showPopover();
  positionPopover(abrPopover, trigger);
  (abrPopover.querySelector('[aria-pressed="true"]') || $('abr-options').firstElementChild).focus();
};
abrPopover.addEventListener('beforetoggle', e => {
  if (e.newState === 'closed') $('abr-pageN').setAttribute('aria-expanded', 'false');
});
$('abr-options').addEventListener('keydown', moveOptionFocus);
$('abr-options').addEventListener('click', e => {
  const option = e.target.closest('button'); if (!option) return;
  abrPopover.hidePopover();
  $('abr-pageN').focus({ preventScroll: true });
  if (+option.value === S.abr.pageN) return;
  S.abr.pageN = +option.value; abrFirstPage(); saveState(); renderAbr();
});
$('abr-extra').addEventListener('click', e => {
  const b = e.target.closest('[data-side]'); if (!b) return;
  S.abr[b.dataset.side] = !S.abr[b.dataset.side]; saveState(); renderAbr();
});
$('abr-show').addEventListener('click', e => {
  const b = e.target.closest('[data-show]'); if (!b) return;
  S.abr.show = b.dataset.show; abrFirstPage(); saveState(); renderAbr();
});
$('abr-list').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const g = b.dataset.abrmore;
  if (g) {
    const group = b.closest('.snd-group'), at = [...$('abr-list').children].indexOf(group), first = abrShown[g];
    abrShown[g] += abrStep(); renderAbr();
    $('abr-list').children[at]?.querySelectorAll('.snd-pick')[first]?.focus({ preventScroll: true });
    return;
  }
  S.abr.sel = b.dataset.abr; saveState(); renderAbr();
  if (narrow.matches) $('abr-stage').scrollIntoView({ block: 'start', behavior: stillness.matches ? 'auto' : 'smooth' });
});
$('abr-keep').onclick = () => {
  if (!abrNow) return;
  const t = abrText(abrNow);
  if (favs.some(x => x.t === t)) return flash($('abr-keep'), T.alreadySaved);
  favs.unshift({ t, s: withSlots(abrState(abrNow), snap) }); store.set(LANG.favsKey, favs); renderFavs(); flash($('abr-keep'), T.saved); bumpCount();
};
$('abr-copy').onclick = () => { if (abrNow) copy(abrText(abrNow), $('abr-copy')); };
$('abr-open').onclick = () => {
  if (!abrNow) return;
  const { name, slots } = abrState(abrNow);
  loadComposer(name, slots);
};

// ---- Vues : Composer, Sonorités ou Abréger ; la collection reste un tiroir commun ----
function viewOf(hash) { return { '#section-composer': 'composer', '#section-sons': 'sons', '#section-abreger': 'abreger' }[hash]; }
function setView(v) {
  S.view = v === 'sons' || v === 'abreger' ? v : 'composer';
  $('name-field').hidden = $('bench-composer').hidden = S.view !== 'composer';
  $('sons-field').hidden = $('section-sons').hidden = S.view !== 'sons';
  $('abr-field').hidden = $('section-abreger').hidden = S.view !== 'abreger';
  if (S.view === 'abreger') renderAbr();
  if (S.view === 'sons') { if (PHON) renderStage(); else renderSounds(); }
  for (const a of document.querySelectorAll('[data-view]')) {
    if (a.dataset.view === S.view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  if (S.view !== 'composer') openSheet(false);
  saveState();
}
setView(viewOf(location.hash) || S.view);

// ---- Liaison et virgule depuis la phrase ----
let gapAt = -1;
const gapEl = i => $('phrase').querySelector(`[data-gap="${i}"]`);
function gapOptions() {
  const sl = S.slots[gapAt];
  $('gap-title').textContent = T.gapTitle(cap(form(gapAt)));
  keepFocus($('gap-options'), () => {
    $('gap-options').innerHTML = `<button type="button" class="chip gap-comma" data-gcomma="1" aria-label="${T.comma}" title="${T.comma}" aria-pressed="${!!sl.comma}">,</button>`
      + LIAS.map(v => `<button type="button" class="chip" data-glia="${esc(v)}" aria-pressed="${v === sl.lia}"${liaClash(sl, v) ? ' disabled' : ''}>${v ? esc(v) : T.linkNone}</button>`).join('');
  });
}
function openGap(i) {
  if (!S.slots[i]) return;
  if (S.active !== i) { S.active = i; shown = step(); listCat = null; chunkSel = slotKey(S.slots[i]); render(); }
  const m = $('gap-menu'), at = gapEl(i);
  gapAt = i; gapOptions();
  m.showPopover();
  const r = at.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
  const left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), innerWidth - w - 8);
  let top = r.bottom + 8;
  if (top + h > innerHeight - 8) top = Math.max(8, r.top - h - 8);
  m.style.left = left + 'px'; m.style.top = top + 'px';
  (m.querySelector('[data-glia][aria-pressed="true"]') || m.querySelector('[data-glia]')).focus();
}
function setGapComma(i, comma) {
  remember();
  S.slots[i].comma = comma;
  render();
  if (gapAt === i && $('gap-menu').matches(':popover-open')) gapOptions();
}
phraseEl.addEventListener('click', e => {
  const control = e.target.closest('[data-comma], [data-gap]');
  if (!control) return;
  if (control.dataset.gap != null) { openGap(+control.dataset.gap); return; }
  const i = +control.dataset.comma;
  const focused = document.activeElement === control;
  setGapComma(i, false);
  if (focused) gapEl(i)?.focus({ preventScroll: true });
});
phraseEl.addEventListener('keydown', e => {
  const control = e.target.closest('[data-comma], [data-gap]');
  if (control && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    if (!e.repeat) control.click();
  }
});
$('gap-options').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || gapAt < 0) return;
  const sl = S.slots[gapAt];
  if (b.dataset.gcomma) { setGapComma(gapAt, !sl.comma); return; }
  remember();
  sl.lia = b.dataset.glia; render();
  $('gap-menu').hidePopover();
});
$('gap-menu').addEventListener('toggle', e => {
  // fermé au clavier (Échap ou choix) : le focus revient sur l'espace de la phrase
  if (e.newState === 'closed' && (!document.activeElement || document.activeElement === document.body || $('gap-menu').contains(document.activeElement))) gapEl(gapAt)?.focus({ preventScroll: true });
});

// ---- Écrans étroits : le lexique s'ouvre en feuille au-dessus de la phrase, par une lettre ou par la barre du bas ----
let sheetFromBar = false;
function openSheet(open, fromBar = false) {
  const was = document.body.classList.contains('sheet-open');
  const now = !!open && narrow.matches;
  if (!now && was && lexiconPopover.matches(':popover-open')) lexiconPopover.hidePopover();
  document.body.classList.toggle('sheet-open', now);
  if (now && !was) { sheetFromBar = fromBar; $('section-lexique').focus({ preventScroll: true }); }
  if (!now && was) (sheetFromBar ? $('sheet-open') : $('stick').querySelector(`[data-sel="${S.active}"]`))?.focus({ preventScroll: true });
}
narrow.addEventListener('change', () => document.body.classList.remove('sheet-open'));
$('sheet-open').onclick = () => openSheet(true, true);
$('sheet-close').onclick = () => openSheet(false);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && document.body.classList.contains('sheet-open') && !$('collection').open && !document.querySelector(':popover-open')) openSheet(false);
});
}
// Fond vivant : de temps en temps, une croix du filigrane pivote doucement (rare, discret, sans JS par image)
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduce.matches) return;
  const layer = document.createElement('div');
  layer.className = 'bg-crosses';
  layer.setAttribute('aria-hidden', 'true');
  const pool = Array.from({ length: 3 }, () => { const c = document.createElement('span'); c.className = 'bg-cross'; layer.append(c); return c; });
  document.body.prepend(layer);
  const GRID = 24, busy = new Set(), timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
  const covered = (x, y) => {
    const el = document.elementFromPoint(x, y);
    if (!el || el === document.body || el === document.documentElement) return false;
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.backgroundImage !== 'none' || !/rgba\(.*,\s*0\)$|transparent/.test(cs.backgroundColor)) return true;
    }
    return el.matches('svg, img, button, input, select, canvas, table, a') || [...el.childNodes].some(c => c.nodeType === 3 && c.textContent.trim());
  };
  const spin = c => {
    for (let k = 0; k < 24; k++) {
      const col = Math.floor((Math.random() * innerWidth + scrollX) / GRID), row = Math.floor((Math.random() * innerHeight + scrollY) / GRID);
      const x = col * GRID + GRID / 2 - scrollX, y = row * GRID + GRID / 2 - scrollY;
      if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
      if ([[0, 0], [-9, 0], [9, 0], [0, -9], [0, 9], [-11, -11], [11, 11]].some(([dx, dy]) => covered(x + dx, y + dy))) continue;
      c.style.left = col * GRID + 'px';
      c.style.top = row * GRID + 'px';
      busy.add(c);
      c.classList.add('live');
      requestAnimationFrame(() => requestAnimationFrame(() => c.classList.add('turn')));
      later(() => c.classList.remove('turn'), 1800 + 2600);
      later(() => { c.classList.remove('live'); busy.delete(c); }, 1800 + 2600 + 1800);
      return;
    }
  };
  const next = () => {
    const free = pool.find(c => !busy.has(c));
    if (free && !document.hidden) spin(free);
    later(next, 4000 + Math.random() * 3000);
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { timers.forEach(clearTimeout); timers.clear(); busy.forEach(c => c.classList.remove('live', 'turn')); busy.clear(); }
    else if (!timers.size) later(next, 4000 + Math.random() * 3000);
  });
  reduce.addEventListener('change', () => { if (reduce.matches) { timers.forEach(clearTimeout); timers.clear(); layer.remove(); } });
  if (!document.hidden) later(next, 3000);
})();
