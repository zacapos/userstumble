// Runs before the page draws, so it never flashes the wrong theme.
let t = null; try { t = localStorage.getItem('theme'); } catch {}
document.documentElement.dataset.theme = t === 'light' || t === 'dark' ? t : matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
