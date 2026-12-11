// Osidura 3D example: Neck-Up HD Bust + 5 Dark Mode Backgrounds
// Script: "Tau gak sih? Budaya lokal ternyata sekeren ini lho!"
import * as THREE from 'three';
import { ctx, W, H, clamp, lerp, seg, eo, eio, eob } from './core/lib.js';
import { L, Wd, T } from './core/timing.js';
import { camera } from './core/engine.js';
import { Human } from './core/human.js';
import { DARK_THEMES, BUST_POS, BUST_LOOK, drawDarkBg, bustStage } from './core/sets.js';
import { pill } from './core/look2d.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lerpV = (a, b, k) => a.clone().lerp(b, k);

function drawHeroCard(title, body, x, y, w, accent, sc = 1) {
  if (sc <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sc, sc);
  const h = 190;
  ctx.fillStyle = 'rgba(15, 18, 28, 0.88)';
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 28); ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 4; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 38px Inter'; ctx.fillStyle = accent;
  ctx.fillText(title, 0, -34, w - 48);
  ctx.font = '800 32px Inter'; ctx.fillStyle = '#F5EFE6';
  ctx.fillText(body, 0, 28, w - 48);
  ctx.restore();
}

export function buildShots(E) {
  const S = [], CUES = [];
  const add = (o) => (S.push(o), o);
  const cue = (t, type, o = {}) => CUES.push({ t: +t.toFixed(3), type, ...o });
  const cut = (i) => (i === 0 ? 0 : L(i) - 0.08);
  const cam = camera(22, 1);

  const blink = (t, base = -0.15) => {
    const m = t % 3.1;
    return m < 0.14 ? lerp(base, 0.95, Math.sin((m / 0.14) * Math.PI)) : base;
  };
  const talkAt = (t) => {
    const w = T.words.find((w) => t >= w.s && t <= w.e);
    if (!w) return 0;
    const u = (t - w.s) / Math.max(0.06, w.e - w.s);
    return Math.sin(u * Math.PI) * (0.45 + 0.55 * Math.abs(Math.sin((t - w.s) * 20)));
  };
  const eyeLook = (t) => [Math.sin(t * 1.3) * 3, Math.sin(t * 0.9) * 1.5];

  const ST = bustStage(E);
  const hero = new Human({ sakera: true, jacket: true, udeng: true, bustOnly: true });
  ST.scene.add(hero.group);

  const BUST_TGT = V3(0, 1.69, 0);
  const renderBust = (theme, lt, d, t, blit, posA, posB, headPose = [0, 0, 0], camA = [0.16, 1.71, 1.04], camB = [-0.14, 1.69, 0.98]) => {
    drawDarkBg(theme, t);
    ST.setTheme(theme);
    hero.pose({
      head: headPose,
      lid: blink(t, -0.16),
      mouth: talkAt(t),
      look: eyeLook(t),
    });
    cam.position.copy(lerpV(V3(...camA), V3(...camB), eio(lt / d)));
    cam.lookAt(BUST_TGT);
    E.render(ST.scene, cam, { ...BUST_LOOK, t });
    const k = eio(seg(lt, 0, Math.min(0.45, d * 0.45)));
    const bx = lerp(posA.x, posB.x, k);
    const by = lerp(posA.y, posB.y, k);
    const bs = lerp(posA.size, posB.size, k);
    blit(bx, by, bs);
  };

  // 1 · HOOK: "Tau gak sih?" — Center HD Bust + Midnight Gold
  {
    const st = cut(0);
    add({
      id: 'S01', at: st, note: 'center HD bust hook, midnightGold',
      draw(lt, d, t, blit) {
        renderBust('midnightGold', lt, d, t, blit,
          BUST_POS.center, BUST_POS.center,
          [-4, 7 * Math.sin(lt * 2.6), -3],
          [0.18, 1.69, 1.08], [0.06, 1.67, 1.0]);
        pill('OSIDURA 3D', 540, 230, eob(seg(lt, 0.1, 0.35)) * 0.85, DARK_THEMES.midnightGold.accent);
      },
    });
    cue(st + 0.08, 'pop', { gain: 0.5 });
  }

  // 2 · "Budaya lokal ternyata sekeren ini lho kalau dibikin modern!" — BottomLeft + Sakera Crimson
  {
    const st = cut(1), kr = Wd('sekeren', 1) - st;
    add({
      id: 'S02', at: st, note: 'bottomLeft HD bust + sakeraCrimson + card',
      draw(lt, d, t, blit) {
        renderBust('sakeraCrimson', lt, d, t, blit,
          BUST_POS.center, BUST_POS.bottomLeft,
          [-2, 10 + Math.sin(lt * 3) * 4, 2],
          [-0.14, 1.67, 1.04], [0.14, 1.67, 1.02]);
        drawHeroCard('OSING × MADURA', 'Budaya Lokal Versi Modern', 540, 560, 880, DARK_THEMES.sakeraCrimson.accent, eob(seg(lt, 0.1, 0.38)));
        if (lt > kr) pill('SEKEREN INI LHO!', 660, 1080, eob(seg(lt, kr, kr + 0.25)) * 0.78, '#FFD43B');
      },
    });
    cue(st, 'whoosh'); cue(st + kr, 'pop');
  }

  // 3 · "Lihat aja udeng batik Osing yang dipadu sama kaos garis Sakera," — TopRight + Cyber Teal
  {
    const st = cut(2), ud = Wd('udeng', 2) - st, sk = Wd('Sakera', 2) - st;
    add({
      id: 'S03', at: st, note: 'topRight HD bust + cyberTeal',
      draw(lt, d, t, blit) {
        renderBust('cyberTeal', lt, d, t, blit,
          BUST_POS.bottomLeft, BUST_POS.topRight,
          [-3, -10 + Math.sin(lt * 2.5) * 4, -2],
          [0.16, 1.68, 1.04], [-0.12, 1.69, 1.0]);
        if (lt > ud) drawHeroCard('BATIK UDENG', 'Ikat Kepala Khas Osing', 540, 740, 840, DARK_THEMES.cyberTeal.glow, eob(seg(lt, ud, ud + 0.25)));
        if (lt > sk) drawHeroCard('KAOS SAKERA', 'Garis Merah-Putih Khas Madura', 540, 990, 840, '#D62828', eob(seg(lt, sk, sk + 0.25)));
      },
    });
    cue(st, 'whoosh'); cue(st + ud, 'pop'); cue(st + sk, 'pop');
  }

  // 4 · "sambil nongkrong bawa kopi di kafe atau jalan ke pasar malam." — BottomRight + Warm Espresso
  {
    const st = cut(3), pm = Wd('pasar', 3) - st;
    add({
      id: 'S04', at: st, note: 'bottomRight HD bust + warmEspresso',
      draw(lt, d, t, blit) {
        renderBust('warmEspresso', lt, d, t, blit,
          BUST_POS.topRight, BUST_POS.bottomRight,
          [2, -8 * Math.sin(lt * 2.4), 2],
          [-0.14, 1.66, 1.04], [0.14, 1.67, 1.0]);
        drawHeroCard('CERITA SANTAI', 'Nongkrong · Ngopi · Jalan Malam', 540, 560, 880, DARK_THEMES.warmEspresso.accent, eob(seg(lt, 0.12, 0.4)));
        if (lt > pm) pill('PASAR MALAM VIBES', 330, 1080, eob(seg(lt, pm, pm + 0.25)) * 0.66, '#F59E0B');
      },
    });
    cue(st, 'whoosh'); cue(st + pm, 'sparkle', { dur: 0.6 });
  }

  // 5 · "Mau cerita santai atau bikin podcast di studio neon juga tetap masuk!" — TopLeft + Royal Indigo
  {
    const st = cut(4), pd = Wd('podcast', 4) - st;
    add({
      id: 'S05', at: st, note: 'topLeft HD bust + royalIndigo',
      draw(lt, d, t, blit) {
        renderBust('royalIndigo', lt, d, t, blit,
          BUST_POS.bottomRight, BUST_POS.topLeft,
          [-2, 10 + Math.sin(lt * 3) * 4, -2],
          [0.14, 1.66, 1.04], [-0.14, 1.67, 1.0]);
        if (lt > pd) drawHeroCard('PODCAST & EDUKASI', 'Cocok di Semua Format Konten', 540, 780, 880, DARK_THEMES.royalIndigo.glow, eob(seg(lt, pd, pd + 0.25)));
      },
    });
    cue(st, 'whoosh'); cue(st + pd, 'pop');
  }

  // 6 · "Jadi, topik seru apa nih yang mau kita bahas berikutnya?" — Back to Center + Midnight Gold
  {
    const st = cut(5);
    add({
      id: 'S06', at: st, note: 'center HD bust ending + midnightGold',
      draw(lt, d, t, blit) {
        renderBust('midnightGold', lt, d, t, blit,
          BUST_POS.topLeft, BUST_POS.center,
          [-3, 4 * Math.sin(lt * 2.4), -2],
          [0.16, 1.67, 1.04], [0.02, 1.67, 0.98]);
        pill('TOPIK BERIKUTNYA?', 540, 230, eob(seg(lt, 0.2, 0.45)) * 0.85, DARK_THEMES.midnightGold.accent);
      },
    });
    cue(st, 'whoosh'); cue(st + 0.3, 'sparkle', { dur: 0.8 });
  }

  return { shots: S, cues: CUES };
}
