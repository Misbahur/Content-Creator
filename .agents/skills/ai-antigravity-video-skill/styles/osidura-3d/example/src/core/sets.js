// Osidura 3D: Neck-Up HD Bust + 5 Dark Mode Backgrounds
// Exports:
//   DARK_THEMES, BUST_POS, BUST_LOOK, drawDarkBg(themeName, t), bustStage(E)
//   (plus legacy 3D sets/props: modernCafe, nightMarket, studioSet, streetCoffee, micPodcast)
import * as THREE from 'three';
import { lightRig } from './engine.js';
import { ctx, W, H } from './lib.js';

const std = (color, rough = 0.65, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
const shadowed = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

export const DARK_THEMES = {
  midnightGold:  { bg0: '#0B0D14', bg1: '#161A26', glow: '#E6B84C', accent: '#E6B84C', inner: '#151824', pattern: 'batik' },
  sakeraCrimson: { bg0: '#120A0D', bg1: '#1F1015', glow: '#D62828', accent: '#E63946', inner: '#1D0F14', pattern: 'stripes' },
  cyberTeal:     { bg0: '#081217', bg1: '#0E2029', glow: '#00E5FF', accent: '#2A9D8F', inner: '#0D1E26', pattern: 'grid' },
  royalIndigo:   { bg0: '#0A0E22', bg1: '#151B3A', glow: '#6366F1', accent: '#E6B84C', inner: '#121733', pattern: 'stars' },
  warmEspresso:  { bg0: '#130E0B', bg1: '#221812', glow: '#F59E0B', accent: '#F59E0B', inner: '#1E1510', pattern: 'bokeh' },
};

export const BUST_POS = {
  center:      { x: 540, y: 740, size: 640 },
  topLeft:     { x: 245, y: 310, size: 350 },
  topRight:    { x: 835, y: 310, size: 350 },
  bottomLeft:  { x: 245, y: 1110, size: 360 },
  bottomRight: { x: 835, y: 1110, size: 360 },
  topCenter:   { x: 540, y: 320, size: 380 },
};

export const BUST_LOOK = {
  transparent: true,
  aperture: 0,
  bloom: 0.06,
  bloomThreshold: 0.96,
  exposure: 0.96,
  vignette: 0.2,
  grain: 0.012,
  warm: 0.06,
};

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function drawDarkBg(themeName = 'midnightGold', t = 0) {
  const th = DARK_THEMES[themeName] || DARK_THEMES.midnightGold;
  const [gr, gg, gb] = hexRgb(th.glow);

  ctx.save();
  // Base vertical gradient
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, th.bg0);
  grad.addColorStop(0.55, th.bg1);
  grad.addColorStop(1, th.bg0);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Ambient moving glow orbs
  const orb = (cx, cy, r, a) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(${gr},${gg},${gb},${a})`);
    g.addColorStop(1, `rgba(${gr},${gg},${gb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };
  orb(260 + Math.sin(t * 0.45) * 90, 420 + Math.cos(t * 0.35) * 70, 560, 0.16);
  orb(820 + Math.cos(t * 0.4) * 80, 1280 + Math.sin(t * 0.38) * 80, 620, 0.14);

  // Subtle thematic pattern
  if (th.pattern === 'batik') {
    ctx.strokeStyle = `rgba(${gr},${gg},${gb},0.075)`;
    ctx.fillStyle = `rgba(${gr},${gg},${gb},0.06)`;
    ctx.lineWidth = 2;
    const step = 120, oy = (t * 14) % step;
    for (let y = -step + oy; y < H + step; y += step) {
      for (let x = 60; x < W; x += step) {
        ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (th.pattern === 'stripes') {
    ctx.strokeStyle = `rgba(${gr},${gg},${gb},0.06)`;
    ctx.lineWidth = 18;
    const shift = (t * 22) % 160;
    for (let x = -H + shift; x < W + H; x += 160) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + H * 0.55, H); ctx.stroke();
    }
  } else if (th.pattern === 'grid') {
    ctx.strokeStyle = `rgba(${gr},${gg},${gb},0.07)`;
    ctx.lineWidth = 1.5;
    const sp = 90, oy = (t * 18) % sp;
    for (let x = 0; x <= W; x += sp) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = -sp + oy; y <= H; y += sp) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
  } else if (th.pattern === 'stars') {
    for (let i = 0; i < 34; i++) {
      const sx = ((i * 197 + 43) % 1020) + 30;
      const sy = ((i * 313 + 79) % 1840) + 40;
      const tw = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.2 + i * 1.7));
      ctx.fillStyle = i % 3 === 0 ? `rgba(230,184,76,${tw})` : `rgba(255,255,255,${tw * 0.7})`;
      ctx.beginPath(); ctx.arc(sx, sy, (i % 3) + 1.5, 0, Math.PI * 2); ctx.fill();
    }
  } else if (th.pattern === 'bokeh') {
    for (let i = 0; i < 14; i++) {
      const bx = ((i * 229 + 70) % 980) + 50;
      const by = ((i * 347 + 90 + t * (10 + (i % 4) * 4)) % (H + 200)) - 100;
      const br = 36 + (i % 4) * 24;
      ctx.fillStyle = `rgba(${gr},${gg},${gb},0.055)`;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Soft edge vignette
  const vig = ctx.createRadialGradient(W / 2, H / 2, W * 0.35, W / 2, H / 2, H * 0.7);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.46)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

export function bustStage(E) {
  const scene = new THREE.Scene();
  scene.environment = E.envMap;
  scene.environmentIntensity = 0.2;
  scene.background = null;

  const L = lightRig(scene, {
    key: '#FFE4C4', keyI: 2.2, keyPos: [1.8, 2.8, 2.8], target: [0, 1.65, 0],
    rimCol: '#E6B84C', rimI: 1.0, sky: '#FFF4E6', ground: '#202432', hemiI: 0.55, shadowBox: 2.0,
  });
  const fill = new THREE.DirectionalLight('#DCE8FF', 0.55);
  fill.position.set(-2.0, 1.8, 2.2);
  scene.add(fill);

  function setTheme(themeName = 'midnightGold') {
    const th = DARK_THEMES[themeName] || DARK_THEMES.midnightGold;
    scene.background = null;
    L.rim.color.set(th.glow);
  }
  setTheme('midnightGold');

  return { scene, lights: L, setTheme };
}

function canvasTex(w, h, draw, rep = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8;
  return t;
}

export function streetCoffee() {
  const g = new THREE.Group();
  const cup = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.033, 0.145, 24), std('#F5EFE6', 0.45)));
  cup.position.y = 0.072; g.add(cup);
  const sleeve = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.037, 0.055, 24), std('#B98253', 0.85)));
  sleeve.position.y = 0.07; g.add(sleeve);
  const lid = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.046, 0.018, 24), std('#1F1F24', 0.35)));
  lid.position.y = 0.15; g.add(lid);
  return g;
}

export function micPodcast() {
  const g = new THREE.Group();
  const darkM = std('#1F1F24', 0.35, { metalness: 0.6 });
  const meshM = std('#8E94A0', 0.4, { metalness: 0.75 });
  const base = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.018, 24), darkM));
  base.position.y = 0.009; g.add(base);
  const stem = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.16, 16), darkM));
  stem.position.y = 0.095; g.add(stem);
  const body = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, 0.11, 20), darkM));
  body.position.set(0, 0.21, 0.015); body.rotation.x = 0.35; g.add(body);
  const head = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.032, 20, 16), meshM));
  head.position.set(0, 0.265, 0.035); g.add(head);
  return g;
}

// ═════════════════════════ (A) MODERN CAFE ═════════════════════════
export function modernCafe(E) {
  const scene = new THREE.Scene();
  scene.environment = E.envMap; scene.environmentIntensity = 0.35;
  scene.background = new THREE.Color('#EEDEC9');
  scene.fog = new THREE.Fog('#EEDEC9', 7, 18);

  const woodTex = canvasTex(512, 512, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      const v = 145 + (i * 23) % 28;
      g.fillStyle = `rgb(${v + 25},${v - 10},${v - 45})`;
      g.fillRect(0, i * h / 8, w, h / 8);
      g.fillStyle = 'rgba(60,35,15,0.28)'; g.fillRect(0, i * h / 8, w, 3);
    }
  }, [5, 5]);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), std('#FFFFFF', 0.55, { map: woodTex }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const wallM = std('#F5EFE6', 0.9);
  const back = shadowed(new THREE.Mesh(new THREE.BoxGeometry(12, 4.2, 0.2), wallM));
  back.position.set(0, 2.1, -2.3); scene.add(back);

  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFE4B8').multiplyScalar(1.4) }));
  sky.position.set(-1.1, 2.0, -2.18); scene.add(sky);
  const frameM = std('#3B2A1E', 0.5);
  for (const [w, h, x, y] of [[2.3, 0.07, -1.1, 2.9], [2.3, 0.07, -1.1, 1.1], [0.07, 1.8, -2.22, 2.0], [0.07, 1.8, 0.02, 2.0], [0.05, 1.8, -1.1, 2.0]]) {
    const b = shadowed(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), frameM)); b.position.set(x, y, -2.15); scene.add(b);
  }

  const lampShade = shadowed(new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 24, 1, true), std('#1F1F24', 0.4, { side: THREE.DoubleSide })));
  lampShade.position.set(0.9, 2.35, -1.2); scene.add(lampShade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshBasicMaterial({ color: '#FFE099' }));
  bulb.position.set(0.9, 2.28, -1.2); scene.add(bulb);

  const tableTop = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 32), std('#B98253', 0.45)));
  tableTop.position.set(0.35, 0.78, 0.55); scene.add(tableTop);
  const leg = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.78, 16), std('#1F1F24', 0.5)));
  leg.position.set(0.35, 0.39, 0.55); scene.add(leg);

  const cup = streetCoffee(); cup.position.set(0.38, 0.805, 0.55); scene.add(cup);

  const L = lightRig(scene, { key: '#FFD8AE', keyI: 2.4, keyPos: [-2.2, 3.4, 2.8], target: [0, 1.1, 0], rimCol: '#FFE6C4', rimI: 0.9, hemiI: 0.65, shadowBox: 3.2 });
  const fill = new THREE.DirectionalLight('#FFF3E0', 0.6); fill.position.set(2, 2, 3); scene.add(fill);
  return { scene, lights: L, cup, update() {} };
}

// ═════════════════════════ (B) NIGHT MARKET ═════════════════════════
export function nightMarket(E) {
  const scene = new THREE.Scene();
  scene.environment = E.envMap; scene.environmentIntensity = 0.15;
  scene.background = new THREE.Color('#0B1A2D');
  scene.fog = new THREE.Fog('#0B1A2D', 5, 16);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), std('#1A2230', 0.85));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const stall = shadowed(new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.0, 0.8), std('#5C3D28', 0.8)));
  stall.position.set(0, 0.5, -2.0); scene.add(stall);
  const canopy = shadowed(new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.14, 1.4), std('#D62828', 0.7)));
  canopy.position.set(0, 2.55, -1.8); canopy.rotation.x = 0.15; scene.add(canopy);

  const lanterns = [];
  const lanternCols = ['#E6B84C', '#D62828', '#FFB347', '#E6B84C', '#D62828'];
  lanternCols.forEach((col, i) => {
    const x = -1.6 + i * 0.8, y = 2.25 + (i % 2) * 0.15, z = -1.1 - (i % 2) * 0.4;
    const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.0, roughness: 0.45 });
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 16), mat);
    l.scale.set(1, 1.25, 1); l.position.set(x, y, z); scene.add(l);
    lanterns.push({ mesh: l, x, y, phase: i * 1.1 });
  });

  const warmSpot = new THREE.PointLight('#FFAA44', 1.4, 8); warmSpot.position.set(0.8, 2.4, 1.8); scene.add(warmSpot);
  const L = lightRig(scene, { key: '#FFC478', keyI: 1.9, keyPos: [1.8, 3.0, 2.6], target: [0, 1.1, 0], rimCol: '#2A9D8F', rimI: 0.9, hemiI: 0.42, shadowBox: 3.2 });
  return {
    scene, lights: L,
    update(t) {
      lanterns.forEach((ln) => { ln.mesh.position.x = ln.x + Math.sin(t * 1.6 + ln.phase) * 0.03; });
    },
  };
}

// ═════════════════════════ (C) STUDIO SET ═════════════════════════
export function studioSet(E) {
  const scene = new THREE.Scene();
  scene.environment = E.envMap; scene.environmentIntensity = 0.18;
  scene.background = new THREE.Color('#0E1018');
  scene.fog = new THREE.Fog('#0E1018', 6, 16);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), std('#171A24', 0.55));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const back = shadowed(new THREE.Mesh(new THREE.BoxGeometry(10, 4.5, 0.2), std('#141722', 0.8)));
  back.position.set(0, 2.2, -2.0); scene.add(back);

  const neon = (x, col) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.8, 12), new THREE.MeshBasicMaterial({ color: col }));
    m.position.set(x, 1.7, -1.85); scene.add(m);
  };
  neon(-1.25, '#00E5FF'); neon(-0.95, '#00E5FF');
  neon(0.95, '#FF2A85'); neon(1.25, '#FF2A85');

  const desk = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.65), std('#222634', 0.4)));
  desk.position.set(0, 0.84, 0.45); scene.add(desk);
  const mic = micPodcast(); mic.position.set(0.18, 0.87, 0.45); scene.add(mic);

  const rimCyan = new THREE.PointLight('#00E5FF', 1.6, 7); rimCyan.position.set(-1.3, 1.7, -0.4); scene.add(rimCyan);
  const rimMag = new THREE.PointLight('#FF2A85', 1.6, 7); rimMag.position.set(1.3, 1.7, -0.4); scene.add(rimMag);
  const L = lightRig(scene, { key: '#FFEAD2', keyI: 2.0, keyPos: [0.4, 2.8, 3.2], target: [0, 1.25, 0], rimCol: '#00E5FF', rimI: 0.85, hemiI: 0.48, shadowBox: 3.2 });
  return { scene, lights: L, mic, update() {} };
}
