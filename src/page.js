// Runs inside the tested page. Returns only what a person could see on the screen right now.
export function readScreen({ words, skims }) {
  const vw = innerWidth, vh = innerHeight;
  document.querySelectorAll('[data-userstumble-id]').forEach((e) => e.removeAttribute('data-userstumble-id'));
  const box = (el) => {
    const r = el.getBoundingClientRect();
    const x1 = Math.max(0, r.left), y1 = Math.max(0, r.top), x2 = Math.min(vw, r.right), y2 = Math.min(vh, r.bottom);
    return x2 - x1 < 4 || y2 - y1 < 4 ? null : { x1, y1, x2, y2, area: (x2 - x1) * (y2 - y1), full: r.width * r.height };
  };
  const faint = (el) => { let o = 1; for (let e = el; e; e = e.parentElement) o *= +getComputedStyle(e).opacity; return o < 0.25; };
  const shown = (el) => (el.checkVisibility ? el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : true);
  // A thing is only visible if nothing (like a cookie banner) is sitting on top of it.
  const spot = (el, b) => {
    const pts = [[0.5, 0.5], [0.2, 0.5], [0.8, 0.5], [0.5, 0.2], [0.5, 0.8]];
    for (const [fx, fy] of pts) {
      const x = b.x1 + (b.x2 - b.x1) * fx, y = b.y1 + (b.y2 - b.y1) * fy;
      let top = document.elementFromPoint(x, y);
      while (top?.shadowRoot) { const t = top.shadowRoot.elementFromPoint(x, y); if (!t || t === top) break; top = t; }
      if (top && (el === top || el.contains(top) || top.contains(el) || top.closest?.('label')?.control === el)) return { x, y };
    }
    return null;
  };
  // Where it is, as a share of the screen: left, top, width, height.
  const rel = (b) => [b.x1 / vw, b.y1 / vh, (b.x2 - b.x1) / vw, (b.y2 - b.y1) / vh].map((n) => +n.toFixed(4));
  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const nameOf = (el) => clean(el.getAttribute('aria-label') || (el.labels?.[0]?.innerText) || el.getAttribute('placeholder') || el.innerText || el.getAttribute('title') || el.querySelector?.('img[alt]')?.alt || (['submit', 'button'].includes(el.type) ? el.value : '')).slice(0, 120);
  const kind = (el) => {
    const role = el.getAttribute('role'), tag = el.tagName.toLowerCase();
    if (role && /^(button|link|checkbox|radio|tab|switch|menuitem|option|combobox)$/.test(role)) return role;
    if (tag === 'a') return 'link';
    if (tag === 'select') return 'dropdown';
    if (tag === 'textarea' || el.isContentEditable) return 'text box';
    if (tag === 'input') return ({ checkbox: 'checkbox', radio: 'radio', submit: 'button', button: 'button', password: 'password box', email: 'email box', file: 'file picker', range: 'slider' })[el.type] || 'text box';
    return 'button';
  };
  const out = [], taken = new Set();
  let id = 0, left = words, hidden = 0;
  const CONTROL = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[role=checkbox],[role=radio],[role=tab],[role=switch],[role=menuitem],[role=option],[role=combobox],[contenteditable=true]';
  const visit = (root) => {
    for (const el of root.children) {
      if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(el.tagName) || !shown(el)) continue;
      const b = box(el);
      if (el.matches(CONTROL)) {
        const p = b && !faint(el) && spot(el, b);
        if (p) {
          const it = { el, kind: kind(el), name: nameOf(el), r: rel(b) };
          if (el.disabled || el.getAttribute('aria-disabled') === 'true') it.disabled = true;
          if (el.type === 'checkbox' || el.type === 'radio') it.checked = el.checked;
          if (/box$|dropdown/.test(it.kind) && it.checked === undefined && el.value) it.value = el.type === 'password' ? '••••' : clean(el.options ? el.selectedOptions[0]?.text : el.value).slice(0, 80);
          if (el.options) it.options = [...el.options].slice(0, 15).map((o) => clean(o.text));
          out.push(it);
        }
        continue;
      }
      if (el.tagName === 'IFRAME') { if (b && spot(el, b)) out.push({ text: `(an embedded box${el.title ? ': ' + clean(el.title) : ''})`, r: rel(b) }); continue; }
      const own = clean([...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' '));
      if (own && b && !taken.has(el) && !faint(el) && spot(el, b)) {
        const block = el.closest('p,li,h1,h2,h3,h4,h5,h6,td,th,label,blockquote,figcaption,dt,dd') || el;
        if (!taken.has(block)) {
          taken.add(block); block.querySelectorAll('*').forEach((c) => taken.add(c));
          const text = clean(block.innerText), size = parseFloat(getComputedStyle(block).fontSize), n = text.split(' ').length;
          if (text) {
            const big = size >= 20 || /^H[1-4]$/.test(block.tagName);
            if (skims && !big && n > 14) hidden++;
            else if (left <= 0) hidden++;
            else {
              const w = text.split(' '); const cut = w.length > left;
              left -= w.length;
              out.push({ text: cut ? w.slice(0, Math.max(left + w.length, 1)).join(' ') + '…' : text, heading: big, r: rel(box(block) || b) });
            }
          }
        }
      }
      visit(el);
      if (el.shadowRoot) visit(el.shadowRoot);
    }
  };
  visit(document.body || document.documentElement);
  // Page order keeps side-by-side columns, like price plans, together.
  for (const i of out) if (i.el) { i.id = ++id; i.el.setAttribute('data-userstumble-id', id); delete i.el; }
  const h = Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight || 0);
  return { title: document.title, url: location.href, items: out, skipped: hidden, above: scrollY > 20, below: scrollY + vh < h - 20, progress: Math.min(100, Math.round(((scrollY + vh) / h) * 100)) };
}

// Simple faults that need no opinion. Also runs inside the tested page.
export function findFaults(phone) {
  const f = [], clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const shown = (el) => (el.checkVisibility ? el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : true);
  const where = (el) => { const id = el.id ? '#' + el.id : ''; const c = typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/)[0] : ''; return `<${el.tagName.toLowerCase()}${id}${c}>`; };
  for (const el of document.querySelectorAll('button,a[href],[role=button],input:not([type=hidden]),select,textarea')) {
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || !shown(el)) continue;
    const field = /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && !['submit', 'button', 'image'].includes(el.type);
    const by = clean((el.getAttribute('aria-labelledby') || '').split(/\s+/).map((i) => i && document.getElementById(i)?.textContent).join(' '));
    const name = by || clean(el.getAttribute('aria-label')) || clean(el.labels?.[0]?.textContent) || clean(el.getAttribute('title')) || (field ? clean(el.placeholder) : clean(el.textContent) || clean(el.value) || clean(el.querySelector('img[alt]')?.alt) || clean(el.querySelector('svg title')?.textContent));
    if (!name && el.getAttribute('aria-hidden') !== 'true') f.push({ kind: field ? 'Box with no label' : 'Button with no name', text: `${where(el)} has nothing that says what it is for` });
    if (phone && !field && el.tagName !== 'A' && r.width < 24 && r.height < 24) f.push({ kind: 'Too small to tap', text: `"${name || where(el)}" is only ${Math.round(r.width)} by ${Math.round(r.height)} pixels` });
  }
  for (const im of document.images) if (im.complete && im.currentSrc && !im.naturalWidth && shown(im)) f.push({ kind: 'Broken picture', text: im.currentSrc.split('?')[0].slice(-80) });
  if (phone && document.documentElement.scrollWidth > innerWidth + 8 && getComputedStyle(document.documentElement).overflowX !== 'hidden' && getComputedStyle(document.body).overflowX !== 'hidden') f.push({ kind: 'Too wide for a phone', text: 'The page slides sideways on a phone' });
  return f.slice(0, 25);
}

// Waits until things stop fading or sliding in, as a person would. Gives up after two seconds.
export async function holdStill() {
  const snap = () => { let s = ''; for (const e of [...document.querySelectorAll('h1,h2,h3,h4,p,li,a,button,input,div')].slice(0, 1500)) { const r = e.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight || !r.width) continue; s += Math.round(r.top) + ',' + (+getComputedStyle(e).opacity).toFixed(1) + ';'; } return s; };
  let last = snap();
  for (let i = 0, same = 0; i < 12 && same < 2; i++) { await new Promise((r) => setTimeout(r, 160)); const now = snap(); same = now === last ? same + 1 : 0; last = now; }
}
