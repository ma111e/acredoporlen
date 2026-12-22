// Choisit la langue avant le premier rendu, remplit les textes d'index.html, puis charge les mots de cette langue et l'application.
// index.html est écrit en français : seul l'anglais remplace ses textes (en.js, html).
(() => {
const FILES = { fr: { words: 'words.js', phon: 'phon.js' }, en: { words: 'words.en.js', phon: 'phon.en.js' } };
const LANG_KEY = 'acredoporlen.lang.v1';
// Langue choisie, sinon français pour qui a déjà des données d'Acredoporlen en français, sinon la langue du navigateur.
const choose = (saved, hasFrench, browser) => saved in FILES ? saved : hasFrench || /^fr\b/i.test(browser || '') ? 'fr' : 'en';
// État à ouvrir après un changement de langue : celui de l'autre langue, ou les mêmes lettres la première fois ; l'onglet reste le même.
const next = (from, to) => ({ ...(to || { name: from.name, seg: from.seg || null }), view: from.view });
if (typeof module !== 'undefined') { module.exports = { choose, next }; return; }

const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const { LANGS } = window, root = document.documentElement;
// ?lang=fr ou ?lang=en (liens du README) : la langue est enregistrée comme un choix, puis retirée de l'adresse
const asked = new URLSearchParams(location.search).get('lang');
if (asked in FILES) {
  try { localStorage.setItem(LANG_KEY, JSON.stringify(asked)); } catch {}
  history.replaceState(null, '', location.pathname + location.hash);
}
const code = asked in FILES ? asked : choose(read(LANG_KEY), !!(read(LANGS.fr.stateKey) || read(LANGS.fr.favsKey)), navigator.language);
const pack = window.LANG = {
  ...LANGS[code],
  phon: FILES[code].phon,
  // state : l'état actuel d'app.js, déjà enregistré dans sa langue
  switchTo(other, state) {
    const key = LANGS[other].stateKey;
    try {
      localStorage.setItem(key, JSON.stringify(next(state, read(key))));
      localStorage.setItem(LANG_KEY, JSON.stringify(other));
      sessionStorage.setItem('acredoporlen.settings', '1');   // rouvre le menu après le rechargement
    } catch { return; }
    history.replaceState(null, '', location.pathname + location.search);   // les lettres de l'adresse passeraient avant celles enregistrées
    location.reload();
  }
};
root.lang = code;
if (pack.html) root.dataset.i18n = 'pending';   // page masquée jusqu'au remplacement des textes (style.css)
const preload = Object.assign(document.createElement('link'), { rel: 'preload', as: 'script', href: FILES[code].words });
document.head.append(preload);

const ATTRS = { 'data-t-title': 'title', 'data-t-label': 'aria-label', 'data-t-placeholder': 'placeholder', 'data-t-content': 'content', 'data-t-href': 'href' };
function fill(texts) {
  for (const el of document.querySelectorAll('[data-t]')) {
    // le premier texte de l'élément : ses icônes et compteurs restent en place
    const node = [...el.childNodes].find(n => n.nodeType === 3 && n.data.trim());
    if (node) node.data = texts[el.dataset.t];
  }
  for (const [from, to] of Object.entries(ATTRS))
    for (const el of document.querySelectorAll(`[${from}]`)) el.setAttribute(to, texts[el.getAttribute(from)]);
}
document.addEventListener('DOMContentLoaded', () => {
  for (const el of document.querySelectorAll('[data-only]')) if (el.dataset.only === code) el.hidden = false; else el.remove();
  if (pack.html) fill(pack.html);
  delete root.dataset.i18n;
  for (const src of [FILES[code].words, 'app.js']) {
    const script = document.createElement('script');
    script.src = src;
    script.async = false;   // dans l'ordre : les mots, puis l'application
    document.body.append(script);
  }
});
})();
