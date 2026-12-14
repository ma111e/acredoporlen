// Applique le thème choisi avant le premier rendu ; sans choix, le thème clair (pas celui du système).
// Anciens noms (acron.*, acorn.*) : reprend les réglages et favoris enregistrés sous les anciens préfixes.
try { for (const k of ['theme.v1', 'state.v1', 'favs.v1', 'state.en.v1', 'favs.en.v1', 'lang.v1']) { const n = 'acredoporlen.' + k; for (const p of ['acorn.', 'acron.']) { const o = p + k, v = localStorage.getItem(o); if (v !== null && localStorage.getItem(n) === null) localStorage.setItem(n, v); localStorage.removeItem(o); } } } catch {}
let savedTheme = null;
try { savedTheme = JSON.parse(localStorage.getItem('acredoporlen.theme.v1')); } catch {}
document.documentElement.dataset.theme = savedTheme === 'dark' ? 'dark' : 'light';
// La barre du navigateur (mobile) prend le fond de la page
const syncThemeColor = () => document.querySelector('meta[name="theme-color"]')?.setAttribute('content', document.documentElement.dataset.theme === 'dark' ? '#1d1b19' : '#f8f7f4');
syncThemeColor();
