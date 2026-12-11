// Captions: ONE word at a time (short words ride along with the next: "a single", "the whole"), white heavy sans with
// a black outline and a soft drop shadow, centre of the screen. No colour highlight. Words keep their punctuation.
// A script line may set "caps": "He bet | his life | savings" to choose the chunks; otherwise they're made automatically.
import { ctx, clamp, lerp, seg, eob } from './lib.js';
import { T, lineWords } from './timing.js';

export const CAP = { y: 1340, size: 88, maxW: 960 };
let caps = [];
const SHORT = /^(a|an|the|to|of|in|on|at|by|and|but|or|so|is|it|he|she|we|i|his|her|my|no|up|for|was)$/i;

function autoChunks(ws) {
  const out = [];
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i], n = ws[i + 1], bare = w.replace(/[^A-Za-z']/g, '');
    if (n && SHORT.test(bare) && !/[,.!?;:]$/.test(w) && (w + n).length <= 11) { out.push([i, i + 1]); i++; } else out.push([i, i]);
  }
  return out;
}

export function buildCaptions(script) {
  _setBrandCta(script);
  caps = [];
  script.lines.forEach((ln, i) => {
    const ws = lineWords(i); if (!ws.length) return;
    const textWords = ln.text.split(/\s+/).filter(Boolean);
    const spoken = ws.length === textWords.length ? textWords : ws.map((w) => w.w);
    if (ln.caps) {
      const nm = (w) => String(w).toLowerCase().replace(/[^a-z0-9']+/g, '');
      let from = 0;
      ln.caps.split('|').map((c) => c.trim()).filter(Boolean).forEach((c, j) => {
        const first = nm(c.split(/\s+/)[0]);
        let idx = j === 0 ? 0 : ws.findIndex((w, k) => k > from && nm(w.w) === first);
        if (idx < 0) idx = Math.min(ws.length - 1, from + 1);
        from = idx; caps.push({ line: i, s: ws[idx].s - 0.03, text: c.replace(/\*/g, '') });
      });
    } else autoChunks(spoken).forEach(([a, b]) => caps.push({ line: i, s: ws[a].s - 0.03, text: spoken.slice(a, b + 1).join(' ') }));
  });
  caps.forEach((c, k) => { const next = caps[k + 1], lineEnd = T.lines[c.line].end; c.e = next ? (next.s - lineEnd > 0.6 && next.line !== c.line ? lineEnd + 0.25 : next.s) : T.dur; });
  return caps;
}
export const captionList = () => caps.map((c) => ({ ...c, words: [{ txt: c.text }] }));

/** draw one caption text at x, y (also used by the style sheet) */
export function captionText(text, x = 540, y = CAP.y, sc = 1) {
  const size = CAP.size;
  ctx.save(); ctx.font = `900 ${size}px Inter`; ctx.letterSpacing = '0px';
  const fit = Math.min(1, CAP.maxW / ctx.measureText(text).width);
  ctx.translate(x, y); ctx.scale(sc * fit, sc * fit); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillText(text, 3, 9);
  ctx.lineWidth = 15; ctx.strokeStyle = '#0B0B10'; ctx.strokeText(text, 0, 0);
  ctx.fillStyle = '#FFFFFF'; ctx.fillText(text, 0, 0);
  ctx.restore();
}
export function drawCaption(t) {
  _drawBrandOverlays(t);
  const c = caps.find((c) => t >= c.s && t < c.e); if (!c) return;
  const lt = t - c.s; captionText(c.text, 540, CAP.y, lt < 0.1 ? lerp(0.86, 1, eob(seg(lt, 0, 0.1))) : 1);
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
