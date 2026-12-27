'use strict';

/* Realistische Effekte: Feuer, Rauch, Staub, Funken, Trümmer, Blitze und Spuren am Boden.
   Nutzt zur Laufzeit rand, pick, clamp, TAU, time und camera aus game.js. */
const FX = (() => {
  const MAX_PARTS = 900, MAX_DECALS = 50, GRAVITY = 950;
  let parts = [], decals = [];

  // Sparstufe: Ruckelt das Spiel länger, entstehen automatisch weniger Teilchen
  let quality = 1, slow = 0;
  function measure(seconds) {
    slow = seconds > 1 / 38 ? slow + seconds : Math.max(0, slow - seconds * 0.5);
    if (slow > 1.5 && quality > 0.25) {
      quality *= 0.6;
      slow = 0;
    }
  }

  /* ---------- Vorgezeichnete Bilder ---------- */
  const R = Math.random;
  function sprite(w, h, paint) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    paint(c.getContext('2d'), w, h);
    return c;
  }
  // Tauscht die Bilder einer Liste gegen Bitmaps, die zeichnet die Grafikkarte viel schneller
  function speedUp(list) {
    if (window.createImageBitmap) list.forEach((c, i) => createImageBitmap(c).then(b => { list[i] = b; }, () => {}));
    return list;
  }
  function blob(x, cx, cy, r, rgb, alpha) {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(${rgb},${alpha})`);
    g.addColorStop(0.4, `rgba(${rgb},${alpha * 0.6})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = g;
    x.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  // Flammenfarbe kühlt mit der Zeit ab: weiß, gelb, orange, dunkelrot
  const FLAME = ['255,248,215', '255,222,120', '255,168,52', '242,104,26', '176,48,16', '92,22,10']
    .map(rgb => sprite(64, 64, x => blob(x, 32, 32, 32, rgb, 1)));
  const puffs = (rgb, alpha) => [0, 1, 2].map(() => sprite(128, 128, x => {
    for (let i = 0; i < 26; i++) {
      const a = R() * 7, d = R() * 34;
      blob(x, 64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 14 + R() * 16, rgb, alpha * (0.5 + R() * 0.5));
    }
  }));
  const SMOKE = puffs('62,58,56', 0.3), DUST = puffs('158,124,86', 0.26), AIR = puffs('214,226,240', 0.05), MIST = puffs('140,80,240', 0.09);
  const BLUE = sprite(64, 64, x => blob(x, 32, 32, 32, '120,170,255', 1));
  const LEAF = ['#6f8f3a', '#a9762f', '#8a4f22', '#c29a3c'].map(c => sprite(32, 20, x => {
    x.fillStyle = c;
    x.beginPath();
    x.moveTo(1, 10);
    x.quadraticCurveTo(12, -3, 31, 10);
    x.quadraticCurveTo(12, 23, 1, 10);
    x.fill();
    x.strokeStyle = '#0005';
    x.beginPath();
    x.moveTo(1, 10);
    x.lineTo(29, 10);
    x.stroke();
  }));

  // Frische Blätter mit Adern und Lichtkante, der Stiel sitzt links
  const SPROUT = speedUp([['#2c7a2f', '#7ccf4e'], ['#226b33', '#5fbf57'], ['#3d8a2c', '#a2dc5c']].map(([dark, light]) => sprite(96, 56, x => {
    const shape = () => {
      x.beginPath();
      x.moveTo(2, 28);
      x.bezierCurveTo(22, 0, 62, 2, 94, 26);
      x.bezierCurveTo(64, 52, 24, 56, 2, 28);
      x.closePath();
    };
    const g = x.createLinearGradient(0, 4, 0, 54);
    g.addColorStop(0, light);
    g.addColorStop(0.5, dark);
    g.addColorStop(0.52, light);
    g.addColorStop(1, dark);
    x.fillStyle = g;
    shape();
    x.fill();
    x.save();
    x.clip();
    x.strokeStyle = '#e4ffc050';
    x.lineWidth = 1.2;
    for (let i = 0; i < 7; i++) {
      const at = 12 + i * 11;
      for (const side of [-1, 1]) {
        x.beginPath();
        x.moveTo(at, 28);
        x.quadraticCurveTo(at + 9, 28 + side * 9, at + 20, 28 + side * 24);
        x.stroke();
      }
    }
    x.restore();
    x.strokeStyle = '#e9ffcb90';
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(2, 28);
    x.quadraticCurveTo(50, 25, 92, 26);
    x.stroke();
    x.strokeStyle = '#0d2a10b0';
    x.lineWidth = 1.5;
    shape();
    x.stroke();
  })));
  const GREEN = speedUp([sprite(64, 64, x => blob(x, 32, 32, 32, '96,255,120', 1)), sprite(64, 64, x => blob(x, 32, 32, 32, '225,255,170', 1))]);

  // Erdklumpen mit unregelmäßigem Rand, Licht von oben links, Krümeln und Schatten
  const CLOD = ['#7a5432', '#644226', '#8a6440', '#553720', '#6f4a2b', '#4a301c', '#7d5b3b', '#5e4029'].map(tone => sprite(64, 64, x => {
    const lump = (cx, cy, r) => {
      x.beginPath();
      for (let i = 0; i <= 11; i++) {
        const a = i / 11 * 6.283, d = r * (0.8 + R() * 0.32);
        x.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
      }
      x.closePath();
    };
    x.save();
    x.shadowColor = '#000b';
    x.shadowBlur = 5;
    x.shadowOffsetX = 2.5;
    x.shadowOffsetY = 4;
    x.fillStyle = tone;
    x.lineJoin = 'round';
    lump(31, 30, 24);
    x.fill();
    x.restore();
    x.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 26; i++) {
      x.fillStyle = R() < 0.5 ? '#ffe0b01c' : '#1005002e';
      lump(R() * 64, R() * 64, 2 + R() * 7);
      x.fill();
    }
    for (let i = 0; i < 46; i++) {
      x.fillStyle = ['#d8b48a60', '#1a0d0590', '#a8a09460'][i % 3];
      x.fillRect(R() * 64, R() * 64, 1 + R() * 2, 1 + R() * 2);
    }
    const g = x.createRadialGradient(21, 18, 2, 33, 32, 31);
    g.addColorStop(0, '#ffe9c670');
    g.addColorStop(0.42, '#00000000');
    g.addColorStop(1, '#0c0502d8');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
  }));

  // Unregelmäßiger Fleck aus vielen Kreisen mit Spritzern nach außen
  function splat(x, color, reach, count) {
    x.fillStyle = color;
    x.beginPath();
    for (let i = 0; i < count; i++) {
      const a = R() * 7, d = Math.pow(R(), 0.7) * reach, r = (1 - d / 128) * 24 * (0.4 + R());
      const px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d;
      x.moveTo(px + r, py);
      x.arc(px, py, Math.max(1.5, r), 0, 7);
    }
    x.fill();
  }
  function bits(x, colors, count, size, reach) {
    for (let i = 0; i < count; i++) {
      const a = R() * 7, d = Math.sqrt(R()) * reach, s = size * (0.4 + R());
      x.save();
      x.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d);
      x.rotate(R() * 7);
      x.fillStyle = '#0005';
      x.fillRect(-s / 2 + 2, -s / 3 + 3, s, s * 0.66);
      x.fillStyle = colors[Math.floor(R() * colors.length)];
      x.beginPath();
      x.moveTo(-s / 2, 0);
      x.lineTo(-s * 0.1, -s * 0.4);
      x.lineTo(s / 2, -s * 0.1);
      x.lineTo(s * 0.2, s * 0.4);
      x.fill();
      x.restore();
    }
  }
  speedUp(CLOD);
  function clods(x, count, from, to, size) {
    for (let i = 0; i < count; i++) {
      const a = R() * 7, d = from + (to - from) * R() ** 1.5, s = size * (0.35 + R() * 0.8);
      x.drawImage(CLOD[i % 8], 128 + Math.cos(a) * d - s, 128 + Math.sin(a) * d - s, s * 2, s * 2);
    }
  }
  // Loch im Boden: die Wand zum Licht hin ist dunkel, die gegenüber angestrahlt
  function pit(x, r) {
    const g = x.createLinearGradient(128 - r * 0.6, 128 - r * 0.8, 128 + r * 0.6, 128 + r * 0.8);
    [[0, '#0d0603'], [0.45, '#2a180c'], [0.8, '#5f3f24'], [1, '#8d6339']].forEach(([at, c]) => g.addColorStop(at, c));
    x.fillStyle = g;
    x.beginPath();
    for (let i = 0; i < 40; i++) {
      const a = i / 40 * 6.283, d = r * (0.94 + R() * 0.12);
      x.lineTo(128 + Math.cos(a) * d, 128 + Math.sin(a) * d);
    }
    x.fill();
    for (let i = 0; i < 60; i++) {                   // Schichten und Krümel an der Wand
      const a = R() * 7, d = r * (0.5 + R() * 0.45), s = r * (0.03 + R() * 0.07);
      x.globalAlpha = 0.6;
      x.drawImage(CLOD[i % 8], 128 + Math.cos(a) * d - s, 128 + Math.sin(a) * d - s, s * 2, s * 2);
    }
    x.globalAlpha = 1;
    const cx = 128 - r * 0.06, cy = 128 - r * 0.08, deep = x.createRadialGradient(cx, cy, r * 0.12, cx, cy, r * 0.82);
    deep.addColorStop(0, '#030100');
    deep.addColorStop(0.55, '#050201e0');
    deep.addColorStop(1, '#05020100');
    x.fillStyle = deep;
    x.fillRect(0, 0, 256, 256);
  }
  const DECAL = {
    // Eingang des Erdtunnels
    hole: x => {
      blob(x, 132, 136, 118, '10,5,2', 0.75);
      splat(x, '#4a301b90', 104, 46);
      clods(x, 70, 62, 118, 9);
      clods(x, 90, 58, 84, 17);
      pit(x, 64);
      clods(x, 26, 62, 74, 11);
    },
    // Krater des Ausbruchs: ausgeworfene Erde, aufgestellte Schollen, tiefes Loch
    crater: x => {
      blob(x, 128, 128, 128, '14,7,3', 0.85);
      for (let i = 0; i < 44; i++) {                 // Strahlen aus feiner Erde
        const a = i / 44 * 6.283 + R() * 0.2, far = 76 + R() * 34;
        for (let d = 40; d < far; d += 7) blob(x, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 17 * (1.25 - d / 128), '84,57,34', 0.4);
      }
      clods(x, 260, 44, 124, 5.5);
      for (let i = 0; i < 17; i++) {                 // hochgedrückte Schollen
        const a = i / 17 * 6.283 + R() * 0.25, d = 58 + R() * 16, w = 7 + R() * 9, h = 6 + R() * 8;
        const px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d, lit = 0.5 - 0.5 * (Math.cos(a) * -0.6 + Math.sin(a) * -0.8);
        x.save();
        x.translate(px, py);
        x.rotate(a);
        const edge = [[-h, -w * 0.7], [h * 0.5, -w], [h, -w * 0.2], [h * 0.7, w * 0.8], [-h * 0.6, w]];
        const slab = (ox, oy) => { x.beginPath(); edge.forEach(([p, q]) => x.lineTo(p + ox, q + oy)); x.closePath(); };
        x.fillStyle = '#0a0502b0';
        slab(4, 3);
        x.fill();
        x.fillStyle = '#3a2413';                     // Bruchkante
        slab(1.5, 1);
        x.fill();
        x.fillStyle = `rgb(${Math.round(112 - lit * 52)},${Math.round(76 - lit * 36)},${Math.round(46 - lit * 22)})`;
        slab(0, 0);
        x.fill();
        x.clip();
        x.globalAlpha = 0.7;                         // krümelige Oberseite
        for (let k = 0; k < 40; k++) {
          const s = 1.5 + R() * 4.5;
          x.drawImage(CLOD[k % 8], (R() - 0.5) * 30 - s, (R() - 0.5) * 36 - s, s * 2, s * 2);
        }
        x.restore();
      }
      clods(x, 150, 48, 90, 9.5);
      pit(x, 50);
      clods(x, 34, 48, 60, 7);
    },
    scorch: x => {
      for (let i = 0; i < 40; i++) {
        const a = R() * 7, d = R() * 62;
        blob(x, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 20 + R() * 36, '8,6,5', 0.32);
      }
      bits(x, ['#ff6a1a', '#ffae3a', '#3a1a10'], 16, 5, 60);
    },
    dirt: x => {
      splat(x, '#4a301b', 112, 60);
      splat(x, '#6a4627', 80, 50);
      blob(x, 128, 134, 66, '14,8,4', 0.95);
      for (let i = 0; i < 34; i++) {
        const a = i / 34 * 6.28 + R() * 0.2, d = 62 + R() * 18, r = 6 + R() * 10;
        const px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d;
        const g = x.createRadialGradient(px - r * 0.4, py - r * 0.5, 1, px, py, r);
        g.addColorStop(0, '#a47748');
        g.addColorStop(1, '#4b2f19');
        x.fillStyle = g;
        x.beginPath();
        x.arc(px, py, r, 0, 7);
        x.fill();
      }
      bits(x, ['#7c5530', '#5a3a1f', '#8d8578'], 26, 12, 116);
    },
    potato: x => { splat(x, '#a98a55', 92, 55); splat(x, '#e2cc93', 66, 45); bits(x, ['#8a6234', '#f0dfae', '#d9bf80'], 26, 20, 88); },
    apple: x => { splat(x, '#8f7a2c99', 100, 60); splat(x, '#f0e2a6', 56, 36); bits(x, ['#b81f2b', '#d8323c', '#fbf2cc'], 26, 20, 90); },
    carrot: x => { splat(x, '#a8501699', 86, 50); splat(x, '#f58a2a', 44, 26); bits(x, ['#ff8f2b', '#ffb05e', '#d96a12', '#5d9a3a'], 34, 18, 96); },
  };
  const decalSprites = {};
  for (const [k, paint] of Object.entries(DECAL)) {
    const scale = k === 'crater' ? 2.5 : 1;          // der Krater ist groß und braucht mehr Bildpunkte
    decalSprites[k] = [0, 1].map(() => sprite(256 * scale, 256 * scale, x => { x.scale(scale, scale); paint(x); }));
  }

  // Gewölbte Metallplatte: Licht fällt quer über den Körper
  const PLATE = sprite(64, 128, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    [[0, '#1d2329'], [0.12, '#58626d'], [0.32, '#dfe7ee'], [0.42, '#a9b4bf'], [0.7, '#626d79'], [0.92, '#2e353c'], [1, '#171b20']]
      .forEach(([at, c]) => g.addColorStop(at, c));
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(6, 2);
    x.lineTo(w - 10, 2);
    x.quadraticCurveTo(w + 4, h / 2, w - 10, h - 2);
    x.lineTo(6, h - 2);
    x.quadraticCurveTo(20, h / 2, 6, 2);
    x.fill();
    x.strokeStyle = '#0b0e11';
    x.lineWidth = 3;
    x.stroke();
    x.save();
    x.clip();
    x.strokeStyle = '#ffffff30';
    x.lineWidth = 1;
    for (let i = 0; i < 16; i++) {
      const a = R() * w, b = R() * h;
      x.beginPath();
      x.moveTo(a, b);
      x.lineTo(a + R() * 22 - 11, b + R() * 14 - 7);
      x.stroke();
    }
    x.restore();
    for (const y of [16, h - 16]) {
      const r = x.createRadialGradient(32, y - 2, 0, 34, y, 6);
      r.addColorStop(0, '#f6fbff');
      r.addColorStop(1, '#3b444d');
      x.fillStyle = r;
      x.beginPath();
      x.arc(34, y, 5, 0, 7);
      x.fill();
    }
  });
  const HELMET = sprite(128, 128, x => {
    const g = x.createRadialGradient(44, 38, 4, 64, 64, 62);
    [[0, '#ffffff'], [0.18, '#d3dce4'], [0.5, '#7f8b97'], [0.85, '#39424b'], [1, '#12161a']].forEach(([at, c]) => g.addColorStop(at, c));
    x.fillStyle = g;
    x.beginPath();
    x.arc(64, 64, 61, 0, 7);
    x.fill();
    x.strokeStyle = '#0b0e11';
    x.lineWidth = 3;
    x.stroke();
  });

  /* ---------- Teilchen ---------- */
  // Nur in Kameranähe erzeugen, der Rest ist ohnehin nicht zu sehen
  const near = (x, y) => Math.abs(x - camera.x) < 1500 && Math.abs(y - camera.y) < 1100;
  function add(kind, x, y, dir, speed, life, size, more) {
    if (parts.length >= MAX_PARTS || (quality < 1 && R() > quality)) return;
    parts.push({ kind, x, y, vx: Math.cos(dir) * speed, vy: Math.sin(dir) * speed, life, max: life, size,
      grow: 0, drag: 2, rot: rand(0, TAU), spin: 0, pic: Math.floor(R() * 12), alpha: 1, ...more });
  }
  function mark(kind, x, y, radius, life) {
    if (decals.length >= MAX_DECALS) decals.shift();
    decals.push({ pic: pick(decalSprites[kind]), x, y, radius, life, max: life, rot: rand(0, TAU) });
  }

  function sparks(x, y, n, color = '#ffd58a', speed = 420) {
    if (!near(x, y)) return;
    for (let i = 0; i < n; i++) add('spark', x, y, rand(0, TAU), rand(0.3, 1) * speed, rand(0.15, 0.5), rand(1, 2.6), { color, drag: 3 });
  }
  function dust(x, y, n, radius, speed) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU);
      add('dust', x + Math.cos(a) * radius * 0.4, y + Math.sin(a) * radius * 0.4, a, rand(0.3, 1) * speed,
        rand(0.6, 1.5), radius * rand(0.5, 0.9), { grow: radius * 0.9, drag: 3.5, spin: rand(-0.8, 0.8), alpha: 0.75 });
    }
  }
  // Brocken fliegen hoch, fallen mit Schwerkraft und hüpfen einmal nach
  function chunks(x, y, n, colors, size, speed) {
    for (let i = 0; i < n; i++) {
      add('chunk', x, y, rand(0, TAU), rand(0.25, 1) * speed, rand(0.7, 1.3), size * rand(0.4, 1.1),
        { color: pick(colors), h: 4, vh: rand(140, 430), drag: 0.8, spin: rand(-12, 12) });
    }
  }

  function flame(b) {
    if (!near(b.x, b.y)) return;
    const back = Math.atan2(-b.vy, -b.vx);
    for (let i = 0; i < 3; i++) {
      add('flame', b.x + rand(-0.5, 0.5) * b.r, b.y + rand(-0.5, 0.5) * b.r, back + rand(-0.5, 0.5), rand(40, 260),
        rand(0.22, 0.5), b.r * rand(1.3, 2.3), { grow: -b.r * 1.6, drag: 3 });
    }
    if (R() < 0.35) add('smoke', b.x, b.y, back + rand(-0.4, 0.4), rand(20, 90), rand(0.7, 1.3), b.r * 1.7, { grow: b.r * 3, alpha: 0.5, spin: rand(-1, 1) });
    if (R() < 0.4) add('spark', b.x, b.y, back + rand(-0.9, 0.9), rand(80, 320), rand(0.3, 0.7), rand(1, 2.4), { color: '#ffb84d' });
  }

  function explosion(x, y, r) {
    if (!near(x, y)) return;
    mark('scorch', x, y, r * 2.6, 7);
    add('flash', x, y, 0, 0, 0.18, r * 9, {});
    for (let i = 0; i < 22; i++) add('flame', x, y, rand(0, TAU), rand(40, 420), rand(0.25, 0.6), r * rand(1.6, 3.4), { grow: r * 1.2, drag: 4.5 });
    for (let i = 0; i < 9; i++) add('smoke', x, y, rand(0, TAU), rand(20, 150), rand(0.9, 1.8), r * rand(1.8, 3), { grow: r * 4, alpha: 0.7, spin: rand(-1, 1) });
    sparks(x, y, 16, '#ffc45a', 620);
  }

  function impact(kind, x, y, r) {
    if (!near(x, y)) return;
    mark(kind, x, y, r * 1.05, 8);
    if (kind === 'dirt') {
      dust(x, y, 12, r * 0.9, 330);
      chunks(x, y, 18, ['#6a4627', '#835a34', '#4a301b', '#8d8578'], 17, 330);
    } else {
      const colors = { potato: ['#e2cc93', '#8a6234', '#d9bf80'], apple: ['#f4e9bb', '#c4242f', '#e0525a'], carrot: ['#ff8f2b', '#ffb05e', '#5d9a3a'] }[kind];
      dust(x, y, 5, r * 0.7, 200);
      chunks(x, y, 22, colors, 15, 380);
      for (let i = 0; i < 16; i++) add('spark', x, y, rand(0, TAU), rand(100, 460), rand(0.2, 0.45), rand(1.5, 3), { color: colors[0], drag: 4 });
    }
  }

  // Ein Wurm bricht aus dem Boden: großer Krater, Erdfontäne und Staubwolke
  function eruption(x, y, radius) {
    if (!near(x, y)) return;
    mark('crater', x, y, radius * 0.98, 12);
    dust(x, y, 10, radius * 0.34, radius * 1.1);     // dichte Wolke über dem Loch
    dust(x, y, 16, radius * 0.4, radius * 3.4);      // Staubring läuft nach außen
    throwClods(x, y, 26, radius * 0.1, radius * 1.3, 620);
    throwClods(x, y, 48, radius * 0.05, radius * 1.9, 520);
    throwClods(x, y, 70, radius * 0.022, radius * 2.7, 460);
  }
  // Erdklumpen fliegen hoch, schlagen auf und bleiben kurz liegen
  function throwClods(x, y, n, size, speed, up) {
    for (let i = 0; i < n; i++) {
      add('clod', x, y, rand(0, TAU), rand(0.15, 1) * speed, rand(1.3, 2.3), size * rand(0.5, 1.25), { h: 4, vh: rand(0.3, 1) * up, drag: 0.9, spin: rand(-7, 7) });
    }
  }

  // Der Wurm gräbt sich ein: Loch mit aufgeworfenem Rand
  function burrow(x, y, r) {
    if (!near(x, y)) return;
    mark('hole', x, y, r * 2.7, 9);
    dust(x, y, 8, r * 1.4, r * 9);
    throwClods(x, y, 34, r * 0.3, r * 9, 300);
  }

  function wind(x, y, radius) {
    if (!near(x, y)) return;
    // Mit Luftwiderstand 3 kommt ein Teilchen etwa Tempo/3 weit
    const v = radius * 3;
    for (let i = 0; i < 34; i++) add('air', x, y, rand(0, TAU), v * rand(0.4, 1), rand(0.5, 1), rand(50, 110), { grow: 150, drag: 3, swirl: 1.1 });
    for (let i = 0; i < 12; i++) add('dust', x, y, rand(0, TAU), v * rand(0.5, 1), rand(0.5, 0.9), rand(30, 60), { grow: 90, drag: 3, alpha: 0.22, swirl: 1 });
    for (let i = 0; i < 46; i++) add('streak', x, y, rand(0, TAU), v * rand(0.6, 1.15), rand(0.35, 0.7), rand(1, 2.4), { drag: 2.6, swirl: 1.3 });
    for (let i = 0; i < 24; i++) add('leaf', x, y, rand(0, TAU), v * rand(0.4, 1.1), rand(0.8, 1.6), rand(12, 22), { drag: 2.6, spin: rand(-14, 14), swirl: 1.6, h: 5, vh: rand(100, 300) });
  }

  function crumbs(x, y, color, dir) {
    if (!near(x, y)) return;
    for (let i = 0; i < 9; i++) {
      add('chunk', x, y, dir + Math.PI + rand(-1.2, 1.2), rand(60, 330), rand(0.4, 0.8), rand(5, 12),
        { color: pick([color, color, '#ffd9d0']), h: 6, vh: rand(80, 280), drag: 1.5, spin: rand(-12, 12) });
    }
  }

  function update(dt) {
    for (const p of parts) {
      p.life -= dt;
      const fade = Math.exp(-p.drag * dt);
      p.vx *= fade;
      p.vy *= fade;
      if (p.swirl) {
        const c = Math.cos(p.swirl * dt), s = Math.sin(p.swirl * dt), vx = p.vx;
        p.vx = vx * c - p.vy * s;
        p.vy = vx * s + p.vy * c;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.size = Math.max(0.5, p.size + p.grow * dt);
      p.rot += p.spin * dt;
      if (p.vh !== undefined) {
        p.h += p.vh * dt;
        p.vh -= GRAVITY * dt;
        if (p.h < 0) {
          p.h = 0;
          p.vh *= -0.35;
          p.vx *= 0.5;
          p.vy *= 0.5;
          p.spin *= 0.5;
        }
      }
    }
    parts = parts.filter(p => p.life > 0);
    for (const d of decals) d.life -= dt;
    decals = decals.filter(d => d.life > 0);
  }

  function drawGround(ctx) {
    for (const d of decals) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, d.life / d.max * 2.2) * 0.9;
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.drawImage(d.pic, -d.radius, -d.radius, d.radius * 2, d.radius * 2);
      ctx.restore();
    }
  }

  function picture(ctx, pic, p, w, h, y = p.y) {
    ctx.save();
    ctx.translate(p.x, y);
    ctx.rotate(p.rot);
    ctx.drawImage(pic, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  function drawAir(ctx) {
    // Erst Rauch und Staub, dann feste Teile, zuletzt alles Leuchtende
    for (const p of parts) {
      const set = p.kind === 'smoke' ? SMOKE : p.kind === 'dust' ? DUST : p.kind === 'air' ? AIR : p.kind === 'mist' ? MIST : null;
      if (!set) continue;
      const t = p.life / p.max;
      ctx.globalAlpha = p.alpha * Math.min(1, t * 1.6, (1 - t) * 8 + 0.2);
      picture(ctx, set[p.pic % 3], p, p.size * 2, p.size * 2);
    }
    for (const p of parts) {
      const t = p.life / p.max;
      if (p.kind === 'chunk') {
        ctx.globalAlpha = Math.min(1, t * 3) * 0.35;
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 2, p.size * 0.6, p.size * 0.35, 0, 0, TAU);
        ctx.fill();
        ctx.save();
        ctx.globalAlpha = Math.min(1, t * 3);
        ctx.translate(p.x, p.y - p.h);
        ctx.rotate(p.rot);
        const s = p.size / 2;
        const outline = () => {
          ctx.beginPath();
          ctx.moveTo(-s, -s * 0.2);
          ctx.lineTo(-s * 0.2, -s * 0.8);
          ctx.lineTo(s, -s * 0.3);
          ctx.lineTo(s * 0.7, s * 0.6);
          ctx.lineTo(-s * 0.5, s * 0.7);
          ctx.closePath();
        };
        ctx.fillStyle = p.color;
        outline();
        ctx.fill();
        ctx.fillStyle = '#0004';
        ctx.beginPath();
        ctx.moveTo(-s, -s * 0.2);
        ctx.lineTo(s * 0.7, s * 0.6);
        ctx.lineTo(-s * 0.5, s * 0.7);
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'clod') {
        // Der Schatten wandert mit der Höhe vom Klumpen weg und wird blasser
        ctx.globalAlpha = Math.min(1, t * 3) * 0.42 / (1 + p.h * 0.012);
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.ellipse(p.x + p.h * 0.35 + 2, p.y + 3, p.size * 0.9, p.size * 0.6, 0, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = Math.min(1, t * 3);
        const k = p.size * (1 + p.h * 0.0016);       // näher an der Kamera wirkt er größer
        picture(ctx, CLOD[p.pic % 8], p, k * 2, k * 2, p.y - p.h);
      } else if (p.kind === 'leaf') {
        ctx.globalAlpha = Math.min(1, t * 3);
        picture(ctx, LEAF[p.pic % 4], p, p.size, p.size * (0.25 + 0.4 * Math.abs(Math.sin(p.rot * 1.7))), p.y - p.h);
      } else if (p.kind === 'streak') {
        ctx.globalAlpha = t * 0.4;
        ctx.strokeStyle = '#eef5ff';
        ctx.lineWidth = p.size;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.09, p.y - p.vy * 0.09);
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const p of parts) {
      const t = p.life / p.max;
      if (p.kind === 'spore') {
        const x = p.x + Math.sin(p.rot + p.life * 4) * p.size * 1.5;
        ctx.globalAlpha = Math.min(1, t * 2, (1 - t) * 6) * 0.85;
        ctx.drawImage(GREEN[p.pic % 2], x - p.size, p.y - p.size, p.size * 2, p.size * 2);
      } else if (p.kind === 'flame') {
        ctx.globalAlpha = Math.min(1, t * 1.8) * 0.42;
        ctx.drawImage(FLAME[Math.min(5, 1 + Math.floor((1 - t) * 5))], p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
      } else if (p.kind === 'flash') {
        ctx.globalAlpha = t * 0.45;
        ctx.drawImage(FLAME[2], p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
      } else if (p.kind === 'spark') {
        ctx.globalAlpha = Math.min(1, t * 2);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  /* ---------- Feuerkugel ---------- */
  function drawFireball(ctx, b) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const at = (pic, k, alpha, jitter) => {
      const s = b.r * k;
      ctx.globalAlpha = alpha;
      ctx.drawImage(pic, b.x - s + rand(-1, 1) * jitter, b.y - s + rand(-1, 1) * jitter, s * 2, s * 2);
    };
    at(FLAME[3], 7, 0.28 + R() * 0.08, 0);      // Lichtschein auf dem Boden
    at(FLAME[4], 2.3, 0.7, b.r * 0.25);
    for (let i = 0; i < 5; i++) {               // brodelnde Oberfläche
      const a = time * 9 + i * 1.26, d = b.r * 0.55, s = b.r * (0.9 + 0.3 * Math.sin(time * 23 + i * 2));
      ctx.globalAlpha = 0.45;
      ctx.drawImage(FLAME[3], b.x + Math.cos(a) * d - s, b.y + Math.sin(a) * d - s, s * 2, s * 2);
    }
    at(FLAME[2], 1.25, 0.6, b.r * 0.1);
    at(FLAME[1], 0.8, 0.75, b.r * 0.05);
    ctx.restore();
  }

  /* ---------- Blitze ---------- */
  // Halbiert die Strecke immer wieder und versetzt die Mitte zufällig, wie bei echten Entladungen
  function zigzag(x1, y1, x2, y2, rough) {
    let pts = [[x1, y1], [x2, y2]];
    for (let level = 0; level < 4; level++) {
      const next = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i], off = rand(-1, 1) * rough;
        const len = Math.hypot(bx - ax, by - ay) || 1;
        next.push([(ax + bx) / 2 - (by - ay) / len * off, (ay + by) / 2 + (bx - ax) / len * off], pts[i]);
      }
      pts = next;
      rough *= 0.55;
    }
    return pts;
  }
  function wormBolts(s) {
    const bolts = [], n = s.segs.length, r = s.radius;
    for (let i = 0; i < n - 1; i += 7) {
      const a = s.segs[i], b = s.segs[Math.min(n - 1, i + 9)];
      bolts.push({ w: 1, pts: zigzag(a.x, a.y, b.x, b.y, r * 1.1) });
    }
    for (let i = 0; i < 5; i++) {
      const p = pick(s.segs), a = rand(0, TAU), d = r + rand(35, 110);
      const pts = zigzag(p.x, p.y, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 26);
      bolts.push({ w: 0.8, pts });
      for (const k of [6, 10]) {
        const [bx, by] = pts[k], ba = a + rand(-1.1, 1.1), bd = d * rand(0.25, 0.5);
        bolts.push({ w: 0.45, pts: zigzag(bx, by, bx + Math.cos(ba) * bd, by + Math.sin(ba) * bd, 12) });
      }
    }
    return bolts;
  }
  function drawBolts(ctx, s) {
    if (!s.bolts || time - s.boltTime > 0.05 || time < s.boltTime) {
      s.bolts = wormBolts(s);
      s.boltTime = time;
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = ctx.lineJoin = 'round';
    for (let i = 0; i < s.segs.length; i += 6) {
      const p = s.segs[i], k = s.radius * 4;
      ctx.globalAlpha = 0.16 + R() * 0.12;
      ctx.drawImage(BLUE, p.x - k, p.y - k, k * 2, k * 2);
    }
    for (const [width, color, alpha] of [[11, '#3f7bff', 0.22], [4.5, '#8fbaff', 0.55], [1.8, '#ffffff', 1]]) {
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha;
      for (const b of s.bolts) {
        ctx.lineWidth = width * b.w;
        ctx.beginPath();
        for (const [x, y] of b.pts) ctx.lineTo(x, y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /* ---------- Heilung ---------- */
  // Start: Blätter und Leuchtsporen wirbeln auf
  function heal(s) {
    const r = s.radius;
    if (!near(s.head.x, s.head.y)) return;
    for (let i = 0; i < 30; i++) {
      const p = pick(s.segs);
      add('spore', p.x, p.y, rand(0, TAU), r * rand(2, 9), rand(0.6, 1.3), rand(3, 7), { drag: 2.5, swirl: 1.5 });
    }
  }
  // Solange er wächst, steigen einzelne Sporen auf
  function spores(s) {
    const p = pick(s.segs), r = s.radius;
    if (R() > 0.45 || !near(p.x, p.y)) return;
    add('spore', p.x + rand(-1, 1) * r, p.y + rand(-1, 1) * r, -Math.PI / 2 + rand(-0.4, 0.4), rand(25, 80), rand(0.8, 1.6), rand(2.5, 6), { drag: 0.4 });
  }
  // Blätter sprießen vom Kopf zum Schwanz aus den Seiten und ziehen sich am Ende wieder zurück
  function drawLeaves(ctx, s) {
    const age = s.healMax - s.heal, r = s.radius, n = s.segs.length;
    for (let i = 3; i < n - 1; i += 3) {
      const grown = clamp((age - i / n * 0.7) / 0.45, 0, 1) * clamp(s.heal / 0.8, 0, 1);
      if (grown <= 0) continue;
      const p = s.segs[i], q = s.segs[i - 1], along = Math.atan2(q.y - p.y, q.x - p.x), size = r * (1.25 + 0.3 * Math.sin(i * 2.4)) * grown;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(along + side * (1.95 + Math.sin(time * 5 + i) * 0.12));
        ctx.drawImage(SPROUT[(i + side + 1) % 3], r * 0.65, -size * 0.3, size, size * 0.6);
        ctx.restore();
      }
    }
  }
  // Lichtwellen laufen durch den Körper. GOATED-Würmer leuchten nicht nach außen, sonst sähe ihre Aura grün aus.
  function drawHealing(ctx, s, goated) {
    const r = s.radius, fade = Math.min(1, s.heal / 0.8, (s.healMax - s.heal) * 4);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < s.segs.length; i += 2) {
      const p = s.segs[i], wave = Math.max(0, Math.sin(i * 0.3 - time * 7)) ** 3, k = r * (goated ? 1 : 1.5 + wave * 0.6);
      ctx.globalAlpha = fade * (0.1 + wave * 0.5);
      ctx.drawImage(GREEN[0], p.x - k, p.y - k, k * 2, k * 2);
      if (wave < 0.3) continue;
      ctx.globalAlpha = fade * wave * 0.55;
      ctx.drawImage(GREEN[1], p.x - r * 0.8, p.y - r * 0.8, r * 1.6, r * 1.6);
    }
    ctx.restore();
  }

  /* ---------- Portal des Teleports ---------- */
  // Wirbel aus leuchtendem Gas mit Spiralarmen, dunkle Mitte und unruhiger Lichtrand
  const VORTEX = speedUp([5, 3].map(arms => sprite(256, 256, x => {
    x.globalCompositeOperation = 'lighter';
    for (let arm = 0; arm < arms; arm++) {
      const start = arm / arms * 6.283 + R() * 0.4;
      for (let i = 0; i < 90; i++) {
        const t = i / 90, a = start + t * 4.4 + (R() - 0.5) * 0.35, d = 18 + t * 92 + (R() - 0.5) * 12;
        const rgb = ['150,80,255', '96,60,255', '214,120,255', '120,150,255'][Math.floor(R() * 4)];
        blob(x, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 5 + 15 * t * (0.5 + R()), rgb, 0.34 * (1 - t) + 0.05);
      }
    }
    for (let i = 0; i < 60; i++) {                   // helle Staubkörner
      const a = R() * 7, d = 30 + R() * 80;
      blob(x, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 1 + R() * 2.4, '240,225,255', 0.9);
    }
  })));
  const PORTAL = speedUp([
    sprite(128, 128, x => {                          // Tiefe
      const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      [[0, '#020006'], [0.5, '#0b0220f8'], [0.78, '#2a0a66c0'], [1, '#2a0a6600']].forEach(([at, c]) => g.addColorStop(at, c));
      x.fillStyle = g;
      x.fillRect(0, 0, 128, 128);
    }),
    sprite(256, 256, x => {                          // Lichtrand
      x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 150; i++) {
        const a = i / 150 * 6.283, d = 92 + Math.sin(a * 5) * 3 + (R() - 0.5) * 7;
        blob(x, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 5 + R() * 9, R() < 0.3 ? '236,205,255' : '160,84,255', 0.3 + R() * 0.3);
      }
    }),
    sprite(128, 128, x => blob(x, 64, 64, 64, '140,70,255', 0.8)),
  ]);
  function drawPortal(ctx, p) {
    const open = Math.min(1, p.age / 0.12) * Math.min(1, p.left / 0.2), r = p.r * 1.5 * open, turn = time * p.spin;
    if (r < 1) return;
    const layer = (pic, size, angle, alpha) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(angle);
      ctx.globalAlpha = alpha;
      ctx.drawImage(pic, -size, -size, size * 2, size * 2);
      ctx.restore();
    };
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    layer(PORTAL[2], r * 2.9, 0, 0.42 + R() * 0.06);        // Schein auf dem Boden
    ctx.globalCompositeOperation = 'source-over';
    layer(PORTAL[0], r * 1.35, 0, 1);
    ctx.globalCompositeOperation = 'lighter';
    layer(VORTEX[0], r * 1.75, turn * 4, 0.9);
    layer(VORTEX[1], r * 1.2, turn * 7, 0.7);
    layer(PORTAL[1], r * 1.42 * (1 + Math.sin(time * 17) * 0.02), -turn * 2.3, 0.95);
    ctx.restore();
  }
  // Funken und Nebel: am Eingang werden sie eingesaugt, am Ausgang herausgeschleudert
  function warp(x, y, r, inward) {
    if (!near(x, y)) return;
    for (let i = 0; i < 34; i++) {
      const a = rand(0, TAU), far = inward ? r * rand(2.2, 4.4) : r * 0.6, v = r * rand(7, 13);
      add('spark', x + Math.cos(a) * far, y + Math.sin(a) * far, inward ? a + Math.PI - 0.5 : a + 0.5, v, rand(0.22, 0.5), rand(1.2, 2.8),
        { color: pick(['#b57bff', '#e2c8ff', '#7f8cff']), drag: 2, swirl: inward ? 2.5 : -2.5 });
    }
    for (let i = 0; i < 9; i++) add('mist', x, y, rand(0, TAU), r * rand(1, 4), rand(0.5, 1), r * rand(1, 1.8), { grow: r * 2, drag: 3, spin: rand(-2, 2), alpha: 0.8 });
  }
  function drawWarpTrail(ctx, a, b, r, strength) {
    const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    g.addColorStop(0, '#8f3dff00');
    g.addColorStop(0.6, '#a868ff');
    g.addColorStop(1, '#f0e2ff');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.strokeStyle = g;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    for (const [width, alpha] of [[1.5, 0.12], [0.7, 0.22], [0.16, 0.8]]) {
      ctx.lineWidth = r * width * (0.4 + 0.6 * strength);
      ctx.globalAlpha = alpha * strength;
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------- Druckwelle des Windes ---------- */
  function drawWave(ctx, w) {
    const p = 1 - w.left / 0.5, r = w.radius * Math.sqrt(p) + 1;
    const g = ctx.createRadialGradient(w.x, w.y, r * 0.72, w.x, w.y, r);
    g.addColorStop(0, 'rgba(225,236,248,0)');
    g.addColorStop(0.85, `rgba(225,236,248,${0.2 * (1 - p)})`);
    g.addColorStop(1, 'rgba(225,236,248,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(w.x, w.y, r, 0, TAU);
    ctx.fill();
  }

  return { update, drawGround, drawAir, drawFireball, drawBolts, drawWave, flame, explosion, impact, eruption, burrow, heal, spores, drawLeaves, drawHealing, warp, drawPortal, drawWarpTrail, wind, sparks, crumbs,
    sprite, blob, speedUp, CLOD, PLATE, HELMET, measure, quality: () => quality, clear: () => { parts = []; decals = []; }, count: () => parts.length };
})();
