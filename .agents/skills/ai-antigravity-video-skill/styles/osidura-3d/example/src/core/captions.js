// Captions: 1-3 words, Inter Black, white with a thick ink outline, ONE yellow word, centre lower third.
// Each script line has "caps": "WHAT IF *YOU | SWALLOW *GUM?"  ("|" = next caption, "*" = the yellow word).
// A chunk longer than 3 words is split automatically, so a long "caps" can never fill the screen.
// Without "caps", the line is chunked automatically (2-3 words, the longest word goes yellow).
// A chunk appears 0.05 s before its first word and stays until the next chunk (or shortly after the line ends).
import { ctx, C, clamp, lerp, seg, eob } from './lib.js';
import { T, lineWords } from './timing.js';

export const CAP = { y: 1480, size: 118, maxW: 940, maxWords: 3 };
let caps = [];

/** split a chunk that is too long into <= maxWords pieces, keeping the yellow word in its own piece */
function splitChunk(c) {
  const ws = c.split(/\s+/).filter(Boolean);
  if (ws.length <= CAP.maxWords) return [c];
  const hi = ws.findIndex((w) => w.startsWith('*'));
  const out = [];
  for (let i = 0; i < ws.length; i += CAP.maxWords) out.push(ws.slice(i, i + CAP.maxWords).join(' '));
  if (hi >= 0 && out.length > 1) {
    // a chunk with several yellow words keeps only the first one; the rest go white
    let seen = false;
    for (let i = 0; i < out.length; i++) out[i] = out[i].split(/\s+/).map((w) => {
      if (!w.startsWith('*')) return w;
      if (seen) return w.slice(1);
      seen = true; return w;
    }).join(' ');
  }
  return out;
}

function autoChunks(text) {
  const ws = text.split(/\s+/).filter(Boolean), out = [];
  for (let i = 0; i < ws.length;) { const n = ws.length - i === 4 ? 2 : Math.min(CAP.maxWords, ws.length - i); out.push(ws.slice(i, i + n)); i += n; }
  return out.map((c) => { const k = c.reduce((b, w, j) => (w.replace(/[^a-zA-Z]/g, '').length > c[b].replace(/[^a-zA-Z]/g, '').length ? j : b), 0); return c.map((w, j) => (j === k ? '*' + w : w)).join(' '); });
}

export function buildCaptions(script) {
  _setBrandCta(script);
  caps = [];
  script.lines.forEach((ln, i) => {
    const chunks = (ln.caps ? ln.caps.split('|') : autoChunks(ln.text)).map((s) => s.trim()).filter(Boolean).flatMap(splitChunk);
    const ws = lineWords(i); if (!ws.length) return;
    const counts = chunks.map((c) => c.split(/\s+/).length), N = counts.reduce((a, b) => a + b, 0);
    const nm = (w) => String(w).toLowerCase().replace(/[^a-z0-9']+/g, '');
    let acc = 0, from = 0;
    chunks.forEach((c, j) => {
      // find the chunk's first word in the spoken line (from where the last chunk started); else place it by word count
      const first = nm(c.split(/\s+/)[0]);
      let idx = j === 0 ? 0 : ws.findIndex((w, k) => k > from && first && (nm(w.w) === first || (first.length > 2 && nm(w.w).startsWith(first))));
      if (idx < 0) idx = Math.max(from + (j ? 1 : 0), Math.min(ws.length - 1, Math.round(acc * ws.length / N)));
      acc += counts[j]; from = idx;
      caps.push({ line: i, s: ws[idx].s - 0.05, words: c.split(/\s+/).map((w) => ({ txt: w.replace('*', ''), hi: w.startsWith('*') })) });
    });
  });
  caps.forEach((c, k) => {
    const next = caps[k + 1], lineEnd = T.lines[c.line].end;
    c.e = next ? (next.s - lineEnd > 0.7 && next.line !== c.line ? lineEnd + 0.35 : next.s) : T.dur;
  });
  return caps;
}
export const captionList = () => caps;

export function drawCaption(t) {
  _drawBrandOverlays(t);
  const c = caps.find((c) => t >= c.s && t < c.e); if (!c) return;
  const lt = t - c.s, size = CAP.size;
  ctx.font = `900 ${size}px Inter`; ctx.letterSpacing = '-1px';
  const sp = size * 0.26;
  c.words.forEach((w) => (w.w = ctx.measureText(w.txt).width));
  const width = (ws) => ws.reduce((a, w) => a + w.w, 0) + sp * (ws.length - 1);
  let lines = [c.words];
  if (width(c.words) > CAP.maxW && c.words.length > 1) {
    let best = null;
    for (let i = 1; i < c.words.length; i++) { const a = c.words.slice(0, i), b = c.words.slice(i), m = Math.max(width(a), width(b)); if (!best || m < best.m) best = { m, l: [a, b] }; }
    lines = best.l;
  }
  const fit = Math.min(1, CAP.maxW / Math.max(...lines.map(width)));
  const sc = (lt < 0.2 ? lerp(0.65, 1, eob(seg(lt, 0, 0.2))) : 1) * fit;
  ctx.save(); ctx.translate(540, CAP.y); ctx.scale(sc, sc);
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.lineJoin = 'round';
  const lh = size, y0 = -(lines.length - 1) * lh / 2;
  lines.forEach((ln, li) => {
    let x = -width(ln) / 2; const y = y0 + li * lh;
    for (const w of ln) {
      ctx.lineWidth = 22; ctx.strokeStyle = '#111'; ctx.strokeText(w.txt, x, y + 6); ctx.strokeText(w.txt, x, y);
      ctx.fillStyle = w.hi ? C.yellow : C.white; ctx.fillText(w.txt, x, y); x += w.w + sp;
    }
  });
  ctx.letterSpacing = '0px'; ctx.restore();
}


// Brand defaults; script.json "brand" overrides them per project (merged from shared/config.json when the project is made).
const _BRAND = {
  name: 'Madura Swasta', handle: 'Misbahur_Rifqi', watermark: 'Madura Swasta | Misbahur_Rifqi',
  ctas: [
    'Suka videonya? Like, Komen, Share & Follow ya!',
    'Jangan lupa Like, Komen & Share ke temenmu! Follow juga ya!',
    'Biar nggak ketinggalan, yuk Like, Komen, Share & Follow!',
    'Dukung terus dengan Like, Komen, Share & Follow ya!',
    'Komen pendapatmu di bawah! Jangan lupa Like, Share & Follow!',
  ],
};
let _brand = _BRAND;
let _brandCtaIdx = 0;
function _setBrandCta(script) {
  const b = script?.brand || {};
  _brand = { ..._BRAND, ...b, ctas: b.ctas && b.ctas.length ? b.ctas : _BRAND.ctas };
  const ctas = _brand.ctas;
  if (typeof script?.ctaIndex === 'number') { _brandCtaIdx = Math.abs(script.ctaIndex) % ctas.length; return; }
  const s = String(script?.title || 'osidura');
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  _brandCtaIdx = h % ctas.length;
}
function _drawBrandOverlays(t) {
  ctx.save();
  // End CTA (last ~2.8 s)
  const dur = T?.dur || 0;
  if (dur > 4 && t >= dur - 2.9 && t < dur - 0.12) {
    const p = Math.min(1, (t - (dur - 2.9)) / 0.28);
    const sc = 0.85 + 0.15 * Math.sin(p * Math.PI * 0.5);
    const msg = _brand.ctas[_brandCtaIdx];
    ctx.save();
    ctx.translate(540, 1795);
    ctx.scale(sc, sc);
    ctx.font = '800 30px Inter, sans-serif';
    const tw = ctx.measureText(msg).width;
    const bw = Math.min(980, tw + 56), bh = 64;
    ctx.fillStyle = 'rgba(15, 18, 26, 0.82)';
    ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 32); ctx.fill();
    ctx.strokeStyle = '#FFD43B'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(msg, 0, 2, 920);
    ctx.restore();
  }
  // Watermark (subtle, transparent at bottom)
  ctx.font = '700 24px Inter, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.strokeText(_brand.watermark, 540, 1872);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.fillText(_brand.watermark, 540, 1872);
  ctx.restore();
}
