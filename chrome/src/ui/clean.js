/* Text written by teachers and students (HTML from Blackboard) is rebuilt from a short list of allowed tags.
   Nothing of the original markup is put in the page as it came: no scripts, no styles from elsewhere, no frames. */
const TAGS = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'SUB', 'SUP', 'UL', 'OL', 'LI', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE', 'CODE', 'HR', 'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TD', 'TH', 'CAPTION', 'A', 'IMG', 'SPAN', 'DIV', 'FIGURE', 'FIGCAPTION', 'DL', 'DT', 'DD', 'MARK', 'SMALL']);
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'LINK', 'META', 'BASE', 'TEMPLATE', 'NOSCRIPT', 'TITLE', 'SVG', 'MATH', 'AUDIO', 'VIDEO']);
const HEAD = { H1: 'H3', H2: 'H3', H3: 'H3', H4: 'H4', H5: 'H4', H6: 'H4' };
const safeUrl = (u, base, img) => { try { const x = new URL(u, base); return /^(https?:|mailto:|tel:)$/.test(x.protocol) || (img && /^data:image\/(png|jpe?g|gif|webp);/i.test(u)) ? x.href : ''; } catch { return ''; } };

/** opts: base (for relative links), link(href) -> href, embed(node) -> an element of ours, or undefined to go on as usual */
export function clean(html, opts = {}) {
  const base = opts.base || 'https://ultra.edu.kuleuven.cloud/';
  const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
  const out = document.createDocumentFragment();
  const walk = (from, to) => {
    for (const n of from.childNodes) {
      if (n.nodeType === 3) { to.appendChild(document.createTextNode(n.data)); continue; }
      if (n.nodeType !== 1) continue;
      if (opts.embed) { const e = opts.embed(n); if (e) { to.appendChild(e); continue; } if (e === null) continue; }
      const t = n.tagName.toUpperCase();
      if (DROP.has(t)) continue;
      if (!TAGS.has(t)) { walk(n, to); continue; }
      if (t === 'IMG') {
        const src = safeUrl(n.getAttribute('src') || '', base, true);
        if (!src) continue;
        const im = document.createElement('img'); im.src = src; im.alt = n.getAttribute('alt') || ''; im.loading = 'lazy'; im.referrerPolicy = 'no-referrer-when-downgrade';
        const w = parseInt(n.getAttribute('width') || (n.style && n.style.width) || '', 10); if (w > 0 && w < 2000 && !/%/.test(n.style ? n.style.width : '')) im.style.width = w + 'px';
        to.appendChild(im); continue;
      }
      const e = document.createElement(HEAD[t] || t);
      if (t === 'A') {
        const href = safeUrl(n.getAttribute('href') || '', base);
        if (href) { e.href = opts.link ? opts.link(href) : href; if (!opts.same || !opts.same(e.href)) { e.target = '_blank'; e.rel = 'noopener'; } }
      }
      if (t === 'TD' || t === 'TH') for (const k of ['colspan', 'rowspan']) { const v = parseInt(n.getAttribute(k), 10); if (v > 1 && v < 60) e.setAttribute(k, v); }
      if (t === 'OL') { const s = parseInt(n.getAttribute('start'), 10); if (s) e.start = s; }
      // weight and slant set by inline styles carry meaning, colours and fonts do not
      if (n.style) { if (/^(bold|[6-9]00)$/.test(n.style.fontWeight)) e.style.fontWeight = '700'; if (n.style.fontStyle === 'italic') e.style.fontStyle = 'italic'; if (/underline/.test(n.style.textDecoration || n.style.textDecorationLine || '')) e.style.textDecoration = 'underline'; if (n.style.textAlign === 'center' && t !== 'DIV') e.style.textAlign = 'center'; }
      walk(n, e);
      // a table can be wider than the page: let it scroll by itself
      if (t === 'TABLE') { const w = document.createElement('div'); w.className = 'tblw'; w.appendChild(e); to.appendChild(w); } else to.appendChild(e);
    }
  };
  walk(doc.body, out);
  // empty paragraphs at the start and the end are only white space
  const blank = (n) => n && ((n.nodeType === 3 && !n.data.trim()) || (n.nodeType === 1 && /^(P|DIV|BR|SPAN)$/.test(n.tagName) && !n.textContent.trim() && !n.matches('.emb') && !n.querySelector('img,hr,.emb')));
  while (blank(out.firstChild)) out.firstChild.remove();
  while (blank(out.lastChild)) out.lastChild.remove();
  return out;
}
export const plain = (html) => { const d = new DOMParser().parseFromString(String(html || '').replace(/<(br|\/p|\/li|\/h\d|\/div)\b[^>]*>/gi, '$& '), 'text/html'); d.querySelectorAll('script,style').forEach((x) => x.remove()); return d.body.textContent.replace(/\s+/g, ' ').trim(); };
/** what someone typed (plain text) as the simple HTML Blackboard keeps: paragraphs, line breaks, links */
export const toHtml = (text) => { const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); return String(text || '').trim().split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>').replace(/\bhttps?:\/\/[^\s<]+[^\s<.,;:!?)]/g, (u) => `<a href="${u}">${u}</a>`)}</p>`).join(''); };
