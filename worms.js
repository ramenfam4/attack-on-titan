'use strict';

/* Realistische Haut und Köpfe für alle Würmer außer dem schwarzen (der steht in blackworm.js).
   Jede Schuppe wird beim Laden Bildpunkt für Bildpunkt als kleines Relief berechnet und aus 13 Richtungen
   beleuchtet. Im Spiel wird pro Körperglied nur noch das passende Bild gezeichnet.
   Nutzt FX, BlackWorm und Maul, zur Laufzeit time, clamp und TAU aus game.js. */
const Worms = (() => {
  const LX = -0.6, LY = -0.8;                          // Richtung zum Licht: oben links
  const { sprite, blob, speedUp } = FX;

  /* ---------- Zufall und Rechnen ---------- */
  const hash = (x, y = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + 7.3) * 43758.5453; return v - Math.floor(v); };
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const grit = Float32Array.from({ length: 65536 }, (_, i) => hash(i & 255, i >> 8));
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
    const g = (p, q) => grit[(q & 255) << 8 | p & 255];
    return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v;
  }
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const dim = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

  /* ---------- Hautarten ----------
     color(a, i, z): a = Winkel um den Körper von -1 (Seite) über 0 (Rücken) bis 1, i = Glied im Muster (0 bis 7), z = Zufall je Schuppe.
     n = Schuppen über die Breite, keel = Kiel in der Schuppenmitte, gloss = Schärfe und spec = Stärke des Glanzes. */
  const CYCLE = 8;
  const saddle = (a, i, size) => Math.hypot(a / size, (i - 3.5) / 2.9);        // Fleck auf dem Rücken: innen < 1
  const SKINS = {
    fire: {                                            // Kornnatter: rote Sättel mit schwarzem Saum
      n: 9, keel: 0.35, gloss: 42, spec: 0.55, rim: [255, 120, 70], eye: ['#ffe9a0', '#ff8a1e', '#8a1204'],
      color: (a, i, z) => {
        const d = saddle(a, i, 0.62), base = mix([226, 34, 26], [248, 74, 40], z * 0.7 + Math.abs(a) * 0.3);
        return d < 0.8 ? mix([158, 8, 14], [122, 4, 10], z) : d < 1.12 ? [58, 6, 8] : base;
      },
    },
    zap: {                                             // Mangroven-Nachtbaumnatter: gelb mit schwarzen Binden
      n: 8, keel: 0.1, gloss: 60, spec: 0.75, rim: [255, 236, 140], eye: ['#fffbd0', '#e8d21a', '#5a4a00'],
      color: (a, i, z) => {
        const w = 0.75 + Math.abs(a) * 1.1 - (hash(i, 3) - 0.5) * 0.3, band = Math.abs(i - 3.5) < w;
        return band ? mix([30, 26, 18], [52, 44, 20], z) : mix([255, 214, 22], [255, 236, 92], z * 0.8);
      },
    },
    wind: {                                            // Blaue Natter: glatt, dunkler Rücken, heller Bauch
      n: 9, keel: 0, gloss: 70, spec: 0.9, rim: [150, 225, 255], eye: ['#e8fbff', '#58c4ff', '#0b3a7a'],
      color: (a, i, z) => {
        const s = Math.abs(a), c = mix(mix([22, 74, 190], [44, 134, 246], smooth(0.05, 0.5, s)), [176, 226, 255], smooth(0.62, 0.95, s));
        return dim(c, 0.86 + z * 0.24);
      },
    },
    earth: {                                           // Königspython: dunkelbraun mit hellen Flecken
      n: 10, keel: 0.2, gloss: 26, spec: 0.3, rim: [214, 170, 120], eye: ['#e8c890', '#8a5a24', '#241204'],
      color: (a, i, z) => {
        const d = Math.hypot((Math.abs(a) - 0.52) / 0.36, (i - 3.5) / 2.7), dot = Math.hypot((Math.abs(a) - 0.52) / 0.1, (i - 3.5) / 0.9);
        if (dot < 1) return [70, 44, 24];
        return d < 0.85 ? mix([190, 134, 74], [214, 164, 104], z) : d < 1.12 ? [232, 196, 142] : mix([74, 45, 24], [98, 62, 34], z);
      },
    },
    iron: {                                            // Stahlschuppen
      n: 6, keel: 0.5, gloss: 34, spec: 0.8, metal: 1, rim: [190, 210, 235], eye: ['#ffffff', '#9fc6e8', '#24384c'],
      color: (a, i, z) => dim([158, 168, 182], 0.82 + z * 0.3),
    },
    ghost: {                                           // Albino-Python: weiß mit blassgelbem Netz und roten Augen
      n: 9, keel: 0, gloss: 48, spec: 0.55, rim: [225, 235, 255], eye: ['#ffd9d9', '#ff5a6e', '#7a0c20'], seam: [226, 168, 172],
      color: (a, i, z) => {
        const d = saddle(a, i, 0.7);
        return d > 0.75 && d < 1.15 ? mix([255, 226, 150], [250, 214, 130], z) : mix([252, 250, 246], [236, 236, 240], z);
      },
    },
    maul: {                                            // nacktes Fleisch: Ringe, Falten, Adern
      ring: true, gloss: 30, spec: 0.75, rim: [255, 170, 205], eye: ['#fff3a0', '#ffb020', '#d92408'],
      color: (a, i, z, x) => {
        const v = Math.abs(noise(a * 5 + 9, (i + x) % CYCLE * 0.9) - 0.5), blotch = noise(a * 3 + 4, (i + x) * 0.8 + 20);
        const c = mix([244, 104, 168], [206, 58, 122], blotch * 0.8);
        return v < 0.035 ? mix([112, 16, 74], c, v / 0.035 * 0.6) : c;
      },
    },
    warp: {                                            // Irisierend violett mit leuchtenden Augenflecken
      n: 9, keel: 0, gloss: 55, spec: 1, shimmer: 1, rim: [170, 130, 255], eye: ['#ffffff', '#d58cff', '#3a0a86'],
      color: (a, i, z) => {
        const d = Math.hypot((Math.abs(a) - 0.4) / 0.2, (i - 3.5) / 1.6);
        return d < 0.75 ? [246, 214, 255] : d < 1.25 ? [70, 20, 150] : mix([126, 48, 226], [92, 30, 184], z * 0.8 + (1 - Math.abs(a)) * 0.2);
      },
      glow: (a, i) => Math.hypot((Math.abs(a) - 0.4) / 0.2, (i - 3.5) / 1.6) < 0.75 ? 0.55 : 0,
    },
    heal: {                                            // Grüner Baumpython: weiße Rückenflecken, gelber Bauch
      n: 10, keel: 0, gloss: 40, spec: 0.5, rim: [190, 255, 140], eye: ['#f4ffc0', '#c8d040', '#3c4a08'],
      color: (a, i, z) => {
        const s = Math.abs(a);
        if (s < 0.13 && i > 1 && i < 6 && z > 0.12) return [236, 248, 222];
        return dim(mix([34, 158, 58], [206, 222, 84], smooth(0.62, 0.98, s)), 0.84 + z * 0.3);
      },
    },
    gold: {                                            // GOATED
      n: 8, keel: 0.3, gloss: 30, spec: 0.9, metal: 0.8, rim: [255, 220, 120], eye: ['#ff9a6a', '#ff2a1a', '#5a0000'],
      color: (a, i, z) => dim([255, 168, 20], 0.84 + z * 0.28),
    },
  };

  /* ---------- Licht auf einem Bildpunkt ---------- */
  // sharp = Tabelle für den Glanz, (nx, ny, nz) = Normale, l = Licht quer zum Körper, out bekommt die Farbe
  const out = [0, 0, 0];
  function shade(skin, sharp, c, nx, ny, nz, ly, lz, ao, glow) {
    const diff = Math.max(0, ny * ly + nz * lz);
    const half = Math.sqrt(ly * ly + (lz + 1) * (lz + 1)), s = Math.min(1, Math.max(0, (ny * ly + nz * (lz + 1)) / half)), edge = (1 - nz) * (1 - nz) * (1 - nz);
    let light = (0.3 + 0.12 * nz + 0.82 * diff) * ao;
    const shine = sharp[s * 1024 | 0] * ao, bounce = edge * 0.42 * (0.5 + ao * 0.5);
    if (skin.metal) {                                  // Metall spiegelt Himmel, Horizont und Boden
      const r = 2 * nz * ny * ly + (2 * nz * nz - 1) * lz, sky = smooth(0.05, 0.25, r) * 0.55 + smooth(0.55, 0.95, r) * 0.75;
      light = light * (1 - skin.metal * 0.6) + skin.metal * ao * (0.2 + sky);
    }
    for (let k = 0; k < 3; k++) out[k] = c[k] * light + (skin.metal ? 90 + c[k] * 0.65 : 255) * shine + skin.rim[k] * bounce + c[k] * glow;
    if (skin.shimmer) {                                // schillert je nach Neigung blau bis pink
      const w = Math.sin((ny * 2.2 + nx * 1.5 + diff) * 4) * 26 * ao;
      out[0] += w;
      out[2] += 12 - w * 0.4;
    }
  }

  /* ---------- Körper ---------- */
  const COLS = 13, CW = 68, CH = 120, EDGE = 54, MID = CH / 2, CENTER = 28, UNIT = EDGE * 0.55, TIP = 7;
  function paintBody(skin) {
    return sprite(COLS * CW, CYCLE * CH, x => {
      const img = x.createImageData(COLS * CW, CYCLE * CH), px = img.data, N = CW * CH;
      const height = new Float32Array(N), inside = new Float32Array(N), ao = new Float32Array(N), glow = new Float32Array(N), color = new Array(N);
      const NX = new Float32Array(N), NY = new Float32Array(N), NZ = new Float32Array(N), sharp = Float32Array.from({ length: 1025 }, (_, i) => (i / 1024) ** skin.gloss * skin.spec + (i / 1024) ** 7 * 0.1);
      for (let row = 0; row < CYCLE; row++) {
        for (let py = 0; py < CH; py++) {
          const v = (py + 0.5 - MID) / EDGE, theta = Math.asin(Math.max(-1, Math.min(1, v))), a = theta / Math.PI * 2;
          for (let ix = 0; ix < CW; ix++) {
            const at = py * CW + ix;
            let border, h, shadeAo, c, g = 0;
            if (skin.ring) {
              border = TIP + 9 * v * v + noise(a * 6, row * 7.7) * 2.5;
              const t = (ix - border) / (UNIT + 4);
              h = Math.sin(Math.max(0, Math.min(1, t)) * Math.PI) ** 0.6 * 4.5 + noise(ix * 0.25 + row * 40, a * 26) * 1.5 + noise(ix * 0.09, a * 9 + row * 5) * 2;
              shadeAo = 0.45 + 0.55 * smooth(0, 0.22, t) * (1 - 0.5 * smooth(0.75, 1.05, t));
              c = skin.color(a, row, 0, (CENTER - ix) / UNIT);
            } else {
              // Schuppen liegen wie Dachziegel, die freie Spitze zeigt zum Schwanz. Jede zweite Reihe ist versetzt.
              const s = a / 2 * skin.n + (row % 2) / 2, k = Math.round(s), d = s - k, e = Math.abs(d) * 2;
              border = TIP + 15 * e ** 1.8;
              const t = (ix - border) / (UNIT + 8), lift = smooth(0, 5, ix - border), id = hash(k, row);
              h = lift * (3.4 - 2.2 * e * e) + (1 - t) * 1.6 + skin.keel * 3 * Math.exp(-((d * 26) ** 2) / 5) * smooth(-0.05, 0.2, t) + noise(ix * 0.5, py * 0.5) * 0.35;
              shadeAo = (1 - 0.62 * smooth(0.72, 1, e) * smooth(0, 6, ix - border)) * (1 - 0.5 * smooth(0.6, 1.1, t)) * (0.6 + 0.4 * lift);
              const ka = (k - (row % 2) / 2) / skin.n * 2;
              c = skin.color(Math.max(-1, Math.min(1, ka)), row, id, 0);
              if (skin.seam) c = mix(c, skin.seam, 0.7 * smooth(0.7, 1, e));
              if (skin.glow) g = skin.glow(ka, row);
              if (skin.metal) c = dim(c, 0.92 + 0.16 * noise(ix * 0.12 + row * 9, py * 1.6));       // Schleifspuren
              else c = dim(c, 0.93 + 0.14 * noise(ix * 0.7, py * 0.7 + row * 50));
            }
            height[at] = h;
            inside[at] = ix - border;
            ao[at] = shadeAo;
            glow[at] = g;
            color[at] = c;
          }
        }
        for (let py = 0; py < CH; py++) {              // Richtung der Oberfläche
          const w = Math.max(-0.999, Math.min(0.999, (py + 0.5 - MID) / EDGE)), cos = Math.sqrt(1 - w * w);
          const up = Math.min(CH - 1, py + 1) * CW, down = Math.max(0, py - 1) * CW;
          for (let ix = 0; ix < CW; ix++) {
            const at = py * CW + ix, dx = height[py * CW + Math.min(CW - 1, ix + 1)] - height[py * CW + Math.max(0, ix - 1)];
            const dy = (height[up + ix] - height[down + ix]) * cos, nx = -dx * 0.24, ny = w - dy * 0.24 * cos, nz = cos + dy * 0.24 * w;
            const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
            NX[at] = nx / l;
            NY[at] = ny / l;
            NZ[at] = Math.max(0, nz / l);
          }
        }
        for (let col = 0; col < COLS; col++) {
          const lit = (col / (COLS - 1) * 2 - 1) * 0.85, len = Math.hypot(lit, 0.68), ly = lit / len, lz = 0.68 / len;
          for (let py = 0; py < CH; py++) {
            const cover = Math.max(0, Math.min(1, (1 - Math.abs((py + 0.5 - MID) / EDGE)) * EDGE + 0.5));
            if (!cover) continue;
            for (let ix = 0; ix < CW; ix++) {
              const at = py * CW + ix, o = ((row * CH + py) * COLS * CW + col * CW + ix) * 4, deep = inside[at];
              if (deep < 0) {                          // Schatten auf der Schuppe dahinter
                px[o + 3] = Math.max(0, 1 + deep / 7) ** 1.5 * 185 * cover;
                continue;
              }
              shade(skin, sharp, color[at], NX[at], NY[at], NZ[at], ly, lz, ao[at], glow[at]);
              px[o] = out[0];
              px[o + 1] = out[1];
              px[o + 2] = out[2];
              px[o + 3] = 255 * cover * Math.min(1, deep + 0.4);
            }
          }
        }
      }
      x.putImageData(img, 0, 0);
    });
  }

  /* ---------- Kopf ---------- */
  const HU = 60, HX = 1.15, HY = 1.4, HW = Math.round(2.85 * HU), HH = Math.round(HY * 2 * HU);
  // Halbe Kopfbreite entlang der Achse, von oben gesehen
  const SHAPE = [[-1.15, 0.9], [-0.7, 0.97], [-0.3, 1.14], [0.05, 1.22], [0.4, 1.12], [0.75, 0.9], [1.05, 0.72], [1.3, 0.56], [1.48, 0.34], [1.56, 0]];
  function wide(x) {
    for (let i = 1; i < SHAPE.length; i++) {
      if (x <= SHAPE[i][0]) {
        const [x0, w0] = SHAPE[i - 1], [x1, w1] = SHAPE[i], t = (x - x0) / (x1 - x0);
        return i === SHAPE.length - 1 ? w0 * Math.sqrt(Math.max(0, 1 - t * t)) : w0 + (w1 - w0) * (t * t * (3 - 2 * t) * 0.5 + t * 0.5);
      }
    }
    return 0;
  }
  const EYE = [0.5, 0.74, 0.25];
  // Große Schilde auf dem Oberkopf, dahinter und an den Seiten kleine Schuppen
  const PLATES = [[0.34, 0], [0.98, 0.17], [0.98, -0.17], [0.7, 0.22], [0.7, -0.22], [0.36, 0.42], [0.36, -0.42], [-0.08, 0.27], [-0.08, -0.27], [1.36, 0], [1.24, 0.3], [1.24, -0.3]];
  for (let i = 0; i < 6; i++) {
    for (let j = -4; j <= 4; j++) {
      const p = [-1.2 + i * 0.2, (j + (i % 2) / 2) * 0.27];
      if (p[0] < -0.35 || Math.abs(p[1]) > 0.6) PLATES.push(p);
    }
  }
  for (const s of [-1, 1]) for (const p of [[0.22, 0.95], [0.5, 1], [0.76, 0.72], [0.98, 0.55], [0.0, 0.8], [0.05, 1.08]]) PLATES.push([p[0], p[1] * s]);

  function paintHead(full) {
    const skin = { ...full, spec: full.spec * 0.3 };   // den Glanz bekommt der Kopf erst beim Zeichnen
    return sprite(HW, HH, x => {
      const img = x.createImageData(HW, HH), px = img.data, H = new Float32Array(HW * HH), seams = new Float32Array(HW * HH), sharp = Float32Array.from({ length: 1025 }, (_, i) => (i / 1024) ** skin.gloss * skin.spec + (i / 1024) ** 7 * 0.1), cell = new Int16Array(HW * HH);
      for (let j = 0; j < HH; j++) {
        for (let i = 0; i < HW; i++) {
          const u = i / HU - HX, v = j / HU - HY, w = wide(u), at = j * HW + i;
          if (Math.abs(v) >= w) { H[at] = -1; continue; }
          let d1 = 9, d2 = 9, best = 0;
          for (let k = 0; k < PLATES.length; k++) {
            const a = u - PLATES[k][0], b = v - PLATES[k][1], d = a * a + b * b;
            if (d < d1) { d2 = d1; d1 = d; best = k; } else if (d < d2) d2 = d;
          }
          d1 = Math.sqrt(d1);
          d2 = Math.sqrt(d2);
          const seam = smooth(0, 0.055, d2 - d1), q = v / w;
          const brow = Math.exp(-(((u - EYE[0]) / 0.3) ** 2) - ((Math.abs(v) - 0.6) / 0.13) ** 2) * 0.12;
          H[at] = Math.sqrt(1 - q * q) * (0.62 - 0.2 * smooth(0.3, 1.5, u)) + brow - 0.05 * Math.exp(-((v / 0.16) ** 2)) * smooth(0.5, 0.9, u) + seam * 0.03 + noise(u * 24, v * 24) * 0.008;
          seams[at] = seam;
          cell[at] = best;
        }
      }
      for (let j = 1; j < HH - 1; j++) {
        for (let i = 1; i < HW - 1; i++) {
          const at = j * HW + i, u = i / HU - HX, v = j / HU - HY;
          if (H[at] < 0) continue;
          const near = o => H[o] < 0 ? 0 : H[o];
          let nx = -(near(at + 1) - near(at - 1)) * HU / 2, ny = -(near(at + HW) - near(at - HW)) * HU / 2, nz = 1;
          const l = Math.hypot(nx, ny, nz), [pu, pv] = PLATES[cell[at]], z = hash(cell[at], 5);
          nx /= l; ny /= l; nz /= l;
          let c = skin.color(clamp(pv * 0.95, -1, 1), pu > -0.3 ? 0 : 7, z, 0);
          // Dunkler Streifen vom Auge zum Kiefer, wie bei vielen Schlangen
          const band = smooth(0.16, 0.05, Math.abs(Math.abs(v) - (0.76 + (0.5 - u) * 0.12))) * smooth(-0.95, -0.4, u) * smooth(1.1, 0.7, u);
          if (!skin.metal) c = mix(c, dim(c, 0.3), band * 0.75);
          c = dim(c, 0.93 + 0.14 * noise(u * 40, v * 40));
          shade(skin, sharp, c, nx, ny, nz, 0, 1, (0.5 + 0.5 * seams[at]) * (0.55 + 0.45 * smooth(0, 0.16, wide(u) - Math.abs(v))), 0);
          const o = at * 4, cover = Math.min(1, (wide(u) - Math.abs(v)) * HU);
          px[o] = out[0]; px[o + 1] = out[1]; px[o + 2] = out[2];
          px[o + 3] = 255 * cover * smooth(-1.15, -0.8, u);          // läuft weich in den Hals über
        }
      }
      x.putImageData(img, 0, 0);
      x.translate(HX * HU, HY * HU);
      x.scale(HU, HU);
      for (const s of [-1, 1]) {                       // Nasenlöcher
        x.fillStyle = '#0a0406d0';
        x.beginPath();
        x.ellipse(1.3, s * 0.21, 0.06, 0.035, s * 0.5, 0, 7);
        x.fill();
      }
      paintEyes(x, skin.eye);
    });
  }

  // Augen mit Lidfalte, strahliger Iris, Schlitzpupille und Spiegelung
  function paintEyes(x, [bright, main, dark]) {
    for (const s of [-1, 1]) {
      const [ex, , er] = EYE, ey = EYE[1] * s;
      x.fillStyle = '#060304';
      x.beginPath();
      x.ellipse(ex, ey, er * 1.2, er * 1.12, 0, 0, 7);
      x.fill();
      const g = x.createRadialGradient(ex, ey, er * 0.1, ex, ey, er);
      g.addColorStop(0, bright);
      g.addColorStop(0.55, main);
      g.addColorStop(1, dark);
      x.fillStyle = g;
      x.beginPath();
      x.arc(ex, ey, er, 0, 7);
      x.fill();
      x.lineWidth = 0.012;
      for (let i = 0; i < 26; i++) {
        const a = i / 26 * 6.283, k = 0.4 + hash(i, 2) * 0.3;
        x.strokeStyle = i % 2 ? '#0000004d' : '#ffffff3d';
        x.beginPath();
        x.moveTo(ex + Math.cos(a) * er * k, ey + Math.sin(a) * er * k);
        x.lineTo(ex + Math.cos(a) * er * 0.93, ey + Math.sin(a) * er * 0.93);
        x.stroke();
      }
      x.fillStyle = '#050203';
      x.beginPath();
      x.ellipse(ex + er * 0.05, ey, er * 0.78, er * 0.24, 0, 0, 7);
      x.fill();
      const lid = x.createLinearGradient(0, ey - s * er * 1.1, 0, ey);         // Schatten des Augenwulstes
      lid.addColorStop(0, '#000000c0');
      lid.addColorStop(1, '#00000000');
      x.fillStyle = lid;
      x.beginPath();
      x.arc(ex, ey, er, 0, 7);
      x.fill();
      x.fillStyle = '#ffffffe8';
      x.beginPath();
      x.arc(ex + er * 0.32, ey + s * er * 0.2, er * 0.15, 0, 7);
      x.fill();
    }
  }

  /* ---------- Hörner und Bart im GOATED-Modus ---------- */
  const GU = 60, GOAT = speedUp([sprite(4.2 * GU, 5 * GU, x => {
    x.scale(GU, GU);
    x.translate(1.9, 2.5);
    x.lineCap = 'round';
    for (const s of [-1, 1]) {
      // Widderhorn aus vielen Wülsten, die zur Spitze hin dünner werden
      for (let i = 0; i <= 46; i++) {
        const t = i / 46, a = -0.5 + t * 3.9, d = 0.92 - t * 0.38;
        const hx = -0.38 + Math.cos(a) * d * 1.02, hy = 1.5 + Math.sin(a) * d * 0.86 - (1 - t) * 0.32, w = 0.4 * (1 - t) ** 0.7 + 0.045;
        const ridge = 0.6 + 0.4 * Math.abs(Math.sin(i * 0.8));
        const g = x.createRadialGradient(hx - w * 0.3, s * hy - w * 0.45, w * 0.05, hx, s * hy, w);
        const tone = (r, gr, b) => `rgb(${r * ridge},${gr * ridge},${b * ridge})`;
        g.addColorStop(0, tone(255 - t * 40, 236 - t * 50, 200 - t * 60));
        g.addColorStop(0.5, tone(206 - t * 60, 168 - t * 55, 118 - t * 40));
        g.addColorStop(1, tone(84, 58, 34));
        x.fillStyle = g;
        x.beginPath();
        x.ellipse(hx, s * hy, w * 0.8, w, a, 0, 7);
        x.fill();
      }
    }
    for (let i = 0; i < 90; i++) {                     // Ziegenbart aus einzelnen Haaren
      const y = (hash(i, 8) - 0.5) * 0.62, len = 0.35 + hash(i, 9) * 0.42 * (1 - Math.abs(y)), v = 150 + hash(i, 4) * 105;
      x.strokeStyle = `rgba(${v},${v * 0.96},${v * 0.88},0.9)`;
      x.lineWidth = 0.022 + hash(i, 6) * 0.018;
      x.beginPath();
      x.moveTo(1.22, y);
      x.quadraticCurveTo(1.5, y * 1.15, 1.42 + len, y * 0.35 + (hash(i, 11) - 0.5) * 0.12);
      x.stroke();
    }
  })]);
  const goat = (ctx, r) => ctx.drawImage(GOAT[0], -1.9 * r, -2.5 * r, 4.2 * r, 5 * r);

  /* ---------- Bilder je Haut, beim ersten Gebrauch oder vorab in der Lobby ---------- */
  const SOFT = speedUp([sprite(64, 64, x => blob(x, 32, 32, 32, '255,255,255', 1)), sprite(64, 64, x => blob(x, 32, 32, 32, '0,0,0', 1))]);
  const pics = {};
  const picsFor = name => pics[name] || (pics[name] = speedUp([paintBody(SKINS[name]), paintHead(SKINS[name]),
    sprite(HW, HH, x => { x.translate(HX * HU, HY * HU); x.scale(HU, HU); paintEyes(x, SKINS[name].eye); })]));
  const prepare = () => Object.keys(SKINS).forEach((name, i) => setTimeout(picsFor, 60 + i * 90, name));
  const skinName = (element, gold) => gold ? 'gold' : SKINS[element] ? element : 'gold';

  function body(ctx, segs, r, view, element, gold = false) {
    if (element === 'dig') return BlackWorm.body(ctx, segs, r, view, { gold });
    if (segs.length < 2) return;
    const sheet = picsFor(skinName(element, gold))[0], P = BlackWorm.slices(segs, r, 6), m = r * 2, k = r / EDGE;
    const world = ctx.getTransform(), z = world.a;
    for (let i = P.length - 2; i >= 0; i--) {          // vom Schwanz zum Kopf
      const p = P[i];
      if ((p.still && i > 0) || p.x < view.l - m || p.x > view.r + m || p.y < view.t - m || p.y > view.b + m) continue;
      const col = Math.round((p.lit + 1) / 2 * (COLS - 1)), high = CH * p.w / EDGE;
      ctx.setTransform(p.tx * z, p.ty * z, -p.ty * z, p.tx * z, p.x * z + world.e, p.y * z + world.f);
      ctx.drawImage(sheet, col * CW, i % CYCLE * CH, CW, CH, -CENTER * k, -high / 2, CW * k, high);
    }
    ctx.setTransform(world);
  }

  function outline(ctx, r) {
    ctx.beginPath();
    for (const s of [-1, 1]) for (let i = 0; i <= 14; i++) {
      const x = s < 0 ? -0.8 + i / 14 * 2.36 : 1.56 - i / 14 * 2.36;
      ctx.lineTo(x * r, s * wide(x) * r);
    }
    ctx.closePath();
  }

  // Kopf im gedrehten Koordinatensystem mit Blick nach +x
  function head(ctx, r, angle, element, { gold = false, seed = 0, color = '#ff69b8' } = {}) {
    if (element === 'maul') {                          // der pinke Wurm trägt sein Maul immer, nur geschlossen
      ctx.save();
      ctx.translate(r * 0.3, 0);
      Maul.draw(ctx, r * 1.25, color, 0.07 + 0.05 * Math.max(0, Math.sin(time * 2.2 + seed)), 0);
      ctx.restore();
      return;
    }
    const set = picsFor(skinName(element, gold)), lx = LX * Math.cos(angle) + LY * Math.sin(angle), ly = LY * Math.cos(angle) - LX * Math.sin(angle);
    // Züngeln: kurz und schnell, dann wieder Pause
    const beat = (time * 0.9 + seed * 0.37) % 2.4;
    if (beat < 0.5) {
      const reach = Math.sin(beat / 0.5 * Math.PI) * r * 0.95, wave = Math.sin(time * 45) * r * 0.14, x0 = r * 1.45;
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.strokeStyle = '#3a0610';
      ctx.lineWidth = Math.max(1, r * 0.09);
      ctx.beginPath();
      ctx.moveTo(x0, 0);
      ctx.quadraticCurveTo(x0 + reach * 0.4, wave * 0.4, x0 + reach * 0.62, wave * 0.6);
      for (const s of [-1, 1]) {
        ctx.moveTo(x0 + reach * 0.62, wave * 0.6);
        ctx.quadraticCurveTo(x0 + reach * 0.85, wave + s * reach * 0.05, x0 + reach, wave + s * reach * 0.2);
      }
      ctx.stroke();
    }
    const alpha = ctx.globalAlpha;
    ctx.globalAlpha = alpha * 0.5;                     // Kopf wirft Schatten auf den Hals
    ctx.drawImage(SOFT[1], (-1.25 - lx * 0.2) * r, (-1.35 - ly * 0.25) * r, r * 2.5, r * 2.7);
    ctx.globalAlpha = alpha;
    ctx.drawImage(set[1], -HX * r, -HY * r, HW / HU * r, HH / HU * r);
    // Licht und Schatten wandern beim Drehen mit
    ctx.save();
    outline(ctx, r);
    ctx.clip();
    ctx.globalAlpha = alpha * 0.7;
    ctx.drawImage(SOFT[1], (0.2 - lx * 1.25 - 1.3) * r, (-ly * 1.25 - 1.3) * r, r * 2.6, r * 2.6);
    ctx.globalAlpha = alpha * 0.17;
    ctx.drawImage(SOFT[0], (0.15 + lx * 0.55 - 0.75) * r, (ly * 0.55 - 0.6) * r, r * 1.5, r * 1.2);
    ctx.restore();
  }

  // Nur die Augen, für den Kopf unter dem Eisenhelm
  const eyes = (ctx, r, element, gold) => ctx.drawImage(picsFor(skinName(element, gold))[2], -HX * r, -HY * r, HW / HU * r, HH / HU * r);

  return { body, head, eyes, goat, prepare };
})();
