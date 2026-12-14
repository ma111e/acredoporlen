// Élisions dans Composer : un segment DO peut prendre « d’Outils », dont la lettre élidée compte dans le sigle.
// Une découpe élidée s'écrit avec son apostrophe (« d’o ») ; une découpe simple garde ses lettres (« do »).
const Elide = (() => {
  const AP = '’';
  const key = (l, el) => el ? l[0] + AP + l.slice(1) : l;
  const parse = k => k.includes(AP) ? { l: k.replace(AP, ''), el: k[0] } : { l: k, el: '' };
  // d ou l (selon la langue), puis une lettre devant laquelle on élide : il reste au mot au moins une lettre du segment
  const can = (l, letters, elides) => l.length > 1 && letters.includes(l[0]) && elides(l.slice(1));
  // un mot (lettres de base b, élision el) commence par la découpe k, avec la même élision
  function fits(b, el, k) {
    const c = parse(k);
    return c.el === (el || '') && b.startsWith(c.el ? c.l.slice(1) : c.l);
  }
  // les lettres du sigle en capitales, marquées : [texte, marqué] — D ’ O utils
  function marks(w, el, n) {
    const k = el ? n - 1 : n;
    const out = el ? [[el.toUpperCase(), true], [AP, false]] : [];
    out.push([w.slice(0, k).toUpperCase(), true]);
    if (w.length > k) out.push([w.slice(k), false]);
    return out;
  }
  const text = (w, el, n) => marks(w, el, n).map(m => m[0]).join('');
  return { AP, key, parse, can, fits, marks, text };
})();
globalThis.Elide = Elide;
if (typeof module !== 'undefined') module.exports = Elide;
