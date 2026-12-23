document.querySelector('.theme').onclick = () => { const r = document.documentElement; r.dataset.theme = r.dataset.theme === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('theme', r.dataset.theme); } catch {} };
const b = document.getElementById('copy'), p = document.getElementById('prompt');
if (b) b.onclick = async () => { try { await navigator.clipboard.writeText(p.textContent); b.textContent = 'Copied'; } catch { getSelection().selectAllChildren(p); b.textContent = 'Selected. Press copy on your keyboard'; } setTimeout(() => (b.textContent = 'Copy'), 4000); };
