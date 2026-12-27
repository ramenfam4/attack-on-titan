'use strict';

/* Zeichnet den Bauern als echtes 3D-Modell (WebGL, ohne Bibliothek).
   Farmer3D.render(...) liefert ein Canvas, das game.js ins Spielfeld malt,
   oder null, wenn der Browser kein WebGL kann. Dann zeichnet game.js die flache Version. */
const Farmer3D = (() => {
  const SIZE = 640;        // Auflösung des Bildes
  const SPAN = 200;        // so viele Modelleinheiten sind im Bild sichtbar
  const MIDDLE = 62;       // Modellhöhe in der Bildmitte
  const PITCH = 0.42;      // Kamera schaut schräg von oben
  const SHADOW = 1024;     // Auflösung der Schattenkarte

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
  let ready = false, lost = false, prog, shadowProg, loc, shadowLoc, shadowMap, meshes;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; ready = false; prog = null; });

  /* ---------- Matrizen (spaltenweise) ---------- */
  const mul = (a, b) => {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
      }
    }
    return o;
  };
  const move = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
  const scale = (x, y, z) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);
  const rotX = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
  const rotY = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); };
  const rotZ = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
  const chain = (...m) => m.reduce(mul);

  /* ---------- Grundkörper: Position + Normale je Ecke ---------- */
  function grid(cols, rows, point) {
    const v = [];
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const a = point(j / cols, i / rows), b = point((j + 1) / cols, i / rows);
        const c = point((j + 1) / cols, (i + 1) / rows), d = point(j / cols, (i + 1) / rows);
        v.push(...a, ...b, ...c, ...a, ...c, ...d);
      }
    }
    return v;
  }
  const sphere = () => grid(28, 18, (u, w) => {
    const a = u * Math.PI * 2, b = w * Math.PI;
    const p = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)];
    return [...p, ...p];
  });
  // Zylinder von y = -1 bis 1, oben mit Radius `top`
  function cylinder(top) {
    const v = grid(28, 1, (u, w) => {
      const a = u * Math.PI * 2, r = top + (1 - top) * w, slope = (1 - top) / 2, n = Math.hypot(1, slope);
      return [Math.cos(a) * r, 1 - 2 * w, Math.sin(a) * r, Math.cos(a) / n, slope / n, Math.sin(a) / n];
    });
    for (const [y, r] of [[1, top], [-1, 1]]) {
      for (let i = 0; i < 28; i++) {
        const a = i / 28 * Math.PI * 2, b = (i + 1) / 28 * Math.PI * 2;
        v.push(0, y, 0, 0, y, 0, Math.cos(a) * r, y, Math.sin(a) * r, 0, y, 0, Math.cos(b) * r, y, Math.sin(b) * r, 0, y, 0);
      }
    }
    return v;
  }
  function box() {
    const v = [];
    for (let axis = 0; axis < 3; axis++) {
      for (const side of [-1, 1]) {
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
          const p = [0, 0, 0], n = [0, 0, 0];
          p[axis] = n[axis] = side;
          p[(axis + 1) % 3] = a;
          p[(axis + 2) % 3] = b;
          v.push(...p, ...n);
        }
      }
    }
    return v;
  }

  // Beliebige Fläche: Normalen werden aus den Nachbarpunkten berechnet
  const surface = (cols, rows, at) => grid(cols, rows, (u, w) => {
    const e = 0.004, p = at(u, w), a = at(u + e, w), b = at(u, Math.min(0.999, Math.max(0.001, w)) + e);
    const q = at(u, Math.min(0.999, Math.max(0.001, w)));
    const du = a.map((v, i) => v - p[i]), dw = b.map((v, i) => v - q[i]);
    let n = [du[1] * dw[2] - du[2] * dw[1], du[2] * dw[0] - du[0] * dw[2], du[0] * dw[1] - du[1] * dw[0]];
    const len = Math.hypot(...n);
    if (len < 1e-9) n = [0, w < 0.5 ? 1 : -1, 0];
    else n = n.map(v => v / len);
    if (n[0] * p[0] + n[1] * p[1] + n[2] * p[2] < 0) n = n.map(v => -v);
    return [...p, ...n];
  });
  const lump = (x, y, z, f) => Math.sin(x * f + 1.3) * Math.sin(y * f * 1.2 + 2.1) + Math.sin(z * f * 0.9 + 0.4) * Math.sin(x * f * 1.4 + 3);
  // Kugel mit Beulen: Kartoffel oder Erdklumpen
  const bumpy = (amount, freq) => surface(32, 22, (u, w) => {
    const a = u * Math.PI * 2, b = w * Math.PI;
    const p = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)];
    const k = 1 + amount * lump(...p, freq) + amount * 0.45 * lump(...p, freq * 2.3);
    return p.map(v => v * k);
  });
  // Apfel mit Mulde an Stiel und Blüte
  const appleShape = () => surface(32, 24, (u, w) => {
    const a = u * Math.PI * 2, b = w * Math.PI, s = Math.sin(b), c = Math.cos(b);
    const r = s * (1 + 0.1 * c), y = c * 0.95 - Math.sign(c) * (c > 0 ? 0.36 : 0.2) * Math.exp(-14 * s * s);
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
  // Karotte: läuft spitz zu und hat Rillen
  const carrotShape = () => surface(26, 40, (u, w) => {
    const a = u * Math.PI * 2, r = 0.4 * Math.pow(1 - w, 0.62) * Math.min(1, w * 14 + 0.2) * (1 + 0.035 * Math.sin(w * 60) + 0.03 * Math.sin(a * 3 + w * 9));
    return [Math.cos(a) * r, 1 - 2.2 * w, Math.sin(a) * r];
  });

  /* ---------- Formen des Bauern ---------- */
  const TAU2 = Math.PI * 2, gauss = (d, s) => Math.exp(-(d * d) / (2 * s * s)), step01 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // Fläche mit frei wählbarem Innenpunkt je Zeile, damit die Normalen immer nach außen zeigen
  const skinOver = (cols, rows, at, inner) => grid(cols, rows, (u, w) => {
    const e = 0.003, v = Math.min(0.996, Math.max(0.001, w)), p = at(u, w), q = at(u, v), a = at(u + e, v), b = at(u, v + e), c = inner(v);
    const du = a.map((k, i) => k - q[i]), dw = b.map((k, i) => k - q[i]);
    let n = [du[1] * dw[2] - du[2] * dw[1], du[2] * dw[0] - du[0] * dw[2], du[0] * dw[1] - du[1] * dw[0]];
    const len = Math.hypot(...n) || 1;
    n = n.map(k => k / len);
    if (n[0] * (q[0] - c[0]) + n[1] * (q[1] - c[1]) + n[2] * (q[2] - c[2]) < 0) n = n.map(k => -k);
    return [...p, ...n];
  });
  // Weiche Kurve durch Zahlenreihen
  function curve(list, t) {
    const f = Math.min(0.99999, Math.max(0, t)) * (list.length - 1), i = Math.floor(f), k = f - i;
    const p = list[Math.max(0, i - 1)], a = list[i], b = list[i + 1], d = list[Math.min(list.length - 1, i + 2)];
    return a.map((v, j) => 0.5 * (2 * v + (b[j] - p[j]) * k + (2 * p[j] - 5 * v + 4 * b[j] - d[j]) * k * k + (3 * v - p[j] - 3 * b[j] + d[j]) * k * k * k));
  }
  // Körperteil aus Querschnitten [y, Tiefe, halbe Breite, halbe Tiefe] von unten nach oben, fold = Stärke der Stofffalten
  const loft = (rings, { cols = 32, rows = 30, fold = 0, square = 1, seed = 0 } = {}) => {
    const ring = w => curve(rings, step01(0, 1, w) * 0.2 + w * 0.8);
    return skinOver(cols, rows, (u, w) => {
      const [y, cz, rx, rz] = ring(w), a = u * TAU2, c = Math.cos(a), s = Math.sin(a), end = Math.min(1, Math.sqrt(Math.min(w, 1 - w) * 30 + 0.0001));
      const wrinkle = fold * (Math.sin(y * 0.55 + Math.sin(a * 2 + seed) * 2.2 + seed) * 0.6 + Math.sin(y * 1.3 - a * 3 + seed * 2) * 0.4);
      const cx = Math.sign(c) * Math.abs(c) ** square, sz = Math.sign(s) * Math.abs(s) ** square;
      return [cx * (rx + wrinkle) * end, y, cz + sz * (rz + wrinkle) * end];
    }, w => { const [y, cz] = ring(Math.min(0.9, Math.max(0.1, w))); return [0, y, cz]; });
  };
  // Schlauch oder Band entlang von Punkten. rx quer, rz nach außen (weg von der Achse axis).
  const sweep = (points, rx, rz = rx, { cols = 10, rows = 26, axis = [0, 0, 0], tip = 1 } = {}) => {
    const at = t => curve(points, t);
    const frame = t => {
      const p = at(t), q = at(Math.min(1, t + 0.01)), o = at(Math.max(0, t - 0.01));
      const norm = v => { const l = Math.hypot(...v) || 1; return v.map(k => k / l); }, T = norm(q.map((v, i) => v - o[i]));
      let O = [p[0] - axis[0], axis[1] === null ? 0 : p[1] - axis[1], p[2] - axis[2]];
      const d = O[0] * T[0] + O[1] * T[1] + O[2] * T[2];
      O = norm(O.map((v, i) => v - T[i] * d));
      return [p, O, [T[1] * O[2] - T[2] * O[1], T[2] * O[0] - T[0] * O[2], T[0] * O[1] - T[1] * O[0]]];
    };
    return skinOver(cols, rows, (u, w) => {
      const [p, O, S] = frame(w), a = u * TAU2, end = Math.min(1, Math.sqrt(Math.min(w, 1 - w) * 24 + 0.0001)) * (1 + (tip - 1) * w);
      return p.map((v, i) => v + (S[i] * Math.cos(a) * rx + O[i] * Math.sin(a) * rz) * end);
    }, w => at(Math.min(0.97, Math.max(0.03, w))));
  };

  // Kopf: ein Ellipsoid, aus dem Stirn, Augenhöhlen, Nase, Wangen und Kinn herausmodelliert sind. +z = Gesicht
  function facePoint(x, y, z) {
    const front = Math.max(0, z), ax = Math.abs(x);
    let k = 0;
    k += 0.62 * gauss(x, 0.115) * gauss(y + 0.1, 0.1) * front;                    // Nasenspitze
    k += 0.3 * gauss(x, 0.085) * gauss(y - 0.12, 0.17) * front;                   // Nasenrücken
    k += 0.24 * gauss(ax - 0.15, 0.065) * gauss(y + 0.15, 0.055) * front;         // Nasenflügel
    k -= 0.17 * gauss(ax - 0.36, 0.13) * gauss(y - 0.12, 0.1) * front;            // Augenhöhlen
    k += 0.13 * gauss(ax - 0.33, 0.22) * gauss(y - 0.33, 0.07) * front;           // Augenbrauenwulst
    k += 0.12 * gauss(ax - 0.55, 0.15) * gauss(y + 0.13, 0.12) * front;           // Wangen
    k += 0.12 * gauss(x, 0.24) * gauss(y + 0.8, 0.16) * front;                    // Kinn
    k -= 0.05 * gauss(ax - 0.95, 0.2) * gauss(y - 0.25, 0.25);                    // Schläfen
    const jaw = 1 - 0.13 * step01(-0.1, -0.95, y);
    return [x * 9.2 * jaw * (1 + k), y * 11.6 * (1 + k * 0.25), z * 9.8 * (1 + k)];
  }
  const onBall = (u, w) => { const a = u * TAU2, b = w * Math.PI; return [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)]; };
  const center = w => [0, Math.cos(w * Math.PI) * 4, 0];
  const faceShape = () => skinOver(72, 56, (u, w) => facePoint(...onBall(u, w)), center);
  // Bart, Koteletten und Haare: dieselbe Kopfform, dort etwas dicker, wo Haar wächst, sonst unter der Haut
  const hairShape = () => skinOver(84, 60, (u, w) => {
    const [x, y, z] = onBall(u, w), p = facePoint(x, y, z), ax = Math.abs(x);
    const mouth = gauss(x, 0.17) * gauss(y + 0.42, 0.055) * (z > 0 ? 1 : 0);
    const beard = step01(-0.2, -0.34, y + Math.max(0, ax - 0.35) * -0.55) * step01(-0.25, 0.1, z) - mouth * 1.4;
    const side = step01(0.72, 0.86, ax) * step01(-0.5, 0, -Math.abs(z - 0.1) + 0.3), back = step01(0.12, -0.2, z) * step01(-0.62, -0.4, y);
    const grown = Math.min(1, Math.max(beard, side * 0.7, back * 0.8));
    const strand = 0.5 * Math.sin(u * 210 + Math.sin(w * 30) * 2) + 0.35 * Math.sin(u * 97 + w * 21);
    const d = -1.3 + grown * (2.1 + 1.5 * step01(-0.5, -0.95, y) * step01(0, 0.5, z) + strand * 0.34);
    return [p[0] + x * d, p[1] + y * d * 1.1 - Math.max(0, beard) * step01(-0.6, -1, y) * 2.6, p[2] + z * d];
  }, center);

  // Hemd: Bauch, Brust, Schultern, Halsansatz. Latz und Träger folgen genau dieser Form.
  const TORSO = [[43, 0.5, 12.6, 10.4], [50, 1.6, 14.4, 12.4], [58, 1.6, 15.3, 13], [66, 0.7, 15.8, 11.8], [74, 0, 16.6, 10.8], [80, -0.5, 16.4, 9.6], [85, -0.8, 11.8, 7.8], [88.5, -0.6, 6.6, 6.4]];
  const torsoFront = (x, y) => {
    let lo = 0, hi = 1;
    for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (curve(TORSO, m)[0] < y) lo = m; else hi = m; }
    const [, cz, rx, rz] = curve(TORSO, lo);
    return cz + rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2));
  };
  const patch = (x0, x1, y0, y1, lift) => skinOver(16, 14, (u, w) => {
    const x = x0 + (x1 - x0) * u, y = y1 + (y0 - y1) * w, rim = Math.min(u, 1 - u, w, 1 - w);
    return [x, y, torsoFront(x, y) + lift * step01(-0.01, 0.05, rim) - 0.2];
  }, () => [(x0 + x1) / 2, (y0 + y1) / 2, -40]);
  const strapShape = () => sweep([[7.4, 71, 12.2], [7.6, 76, 11.4], [7.8, 81.5, 8.6], [8.1, 86, 2], [7.8, 84.5, -5], [6, 78, -10], [3.4, 68, -12.2], [1.5, 56, -12.4]], 1.7, 0.6, { axis: [0, null, -0.5], rows: 34 });
  const collarShape = () => skinOver(40, 8, (u, w) => {
    const a = (u - 0.5) * 5.5 - Math.PI / 2, r = 6.6 + w * 2.3 + Math.max(0, -Math.sin(a) - 0.4) * -0.6;
    return [Math.cos(a) * r, 90.5 - w * 3.6 - 1.2 * Math.max(0, Math.sin(a)), Math.sin(a) * r * 0.95 - 0.3];
  }, () => [0, 86, 0]);

  // Strohhut: Krempe mit Schwung und Fransen, eingedrückte Krone
  const HAT = [[0, 10.2], [3.5, 9.6], [6.6, 11], [8.8, 9.4], [9.7, 5], [10.2, 0.4], [12, -0.3], [15, -0.3], [18, 0.6]];
  const hatShape = () => skinOver(72, 44, (u, w) => {
    const a = u * TAU2, [r, y] = curve(HAT, w), out = step01(0.6, 1, w), k = 1 + out * (0.035 * Math.sin(a * 23) * Math.sin(a * 7) + 0.03 * Math.sin(a * 3 + 1));
    return [Math.cos(a) * r * k, y + out * (2.4 * Math.cos(a * 2) - 0.8 + 0.5 * Math.sin(a * 5)), Math.sin(a) * r * k * 1.04];
  }, w => w < 0.6 ? [0, 0, 0] : [0, -60, 0]);
  const bandShape = () => skinOver(40, 6, (u, w) => { const a = u * TAU2, r = 10.5 - w * 0.35; return [Math.cos(a) * r, 0.6 + w * 3.2, Math.sin(a) * r * 1.04]; }, () => [0, 2, 0]);

  // Arbeitsschuh entlang von z: Ferse, Spann, Kappe
  const shoe = (grow, y0, y1) => skinOver(30, 26, (u, w) => {
    const a = u * TAU2, z = -6.6 - grow + w * (21 + grow * 2), t = w, end = Math.sqrt(Math.min(1, Math.min(t * 7, (1 - t) * 5)));
    const half = (4.3 + 1.1 * step01(0.35, 0.75, t) + grow) * end, top = y1 === null ? (7.8 - 3.9 * step01(0.3, 0.72, t)) * (0.35 + 0.65 * end) : y1;
    const c = Math.cos(a), s = Math.sin(a), f = v => Math.sign(v) * Math.abs(v) ** 0.55;
    return [f(c) * half, y0 + (f(s) * 0.5 + 0.5) * (top - y0), z];
  }, w => [0, 2, -4 + Math.min(0.9, Math.max(0.1, w)) * 17]);

  // Faust um einen Stiel, der entlang von z durch (0, -4, 0) läuft
  const finger = (z, r) => sweep(Array.from({ length: 9 }, (_, i) => { const a = 2.7 - i * 0.62; return [Math.cos(a) * 2.9, -4 + Math.sin(a) * -2.9, z]; }), r, r, { axis: [0, -4, z], rows: 20, cols: 9 });

  // Alle Formen, berechnet beim ersten Gebrauch oder vorab in der Lobby
  const SHAPES = {
    ball: () => sphere(),
    tube: () => cylinder(1),
    taper: () => cylinder(0.8),
    box: () => box(),
    potato: () => bumpy(0.075, 1.9),
    dirt: () => bumpy(0.13, 2.7),
    apple: () => appleShape(),
    carrot: () => carrotShape(),
    face: () => faceShape(),
    hair: () => hairShape(),
    hat: () => hatShape(),
    hatband: () => bandShape(),
    torso: () => loft(TORSO, { cols: 44, rows: 40, fold: 0.32, square: 0.9 }),
    waist: () => loft([[34, 0, 9, 8], [38, 0, 13.6, 11.4], [45, 0.8, 15.9, 13.6], [53, 1.7, 17, 14.9], [57, 1.8, 17, 14.8]], { cols: 40, fold: 0.22, seed: 2 }),
    bib: () => patch(-8.6, 8.6, 54, 72.5, 1.5),
    pocket: () => patch(-4.8, 4.8, 58, 67, 2.3),
    strap: () => strapShape(),
    collar: () => collarShape(),
    sleeve: () => loft([[-19, 0, 4.9, 4.9], [-12, 0, 5.3, 5.4], [-5, 0, 5.7, 6], [0, -0.2, 5.4, 6], [3.6, -0.6, 3.4, 4.6]], { fold: 0.4, seed: 1 }),
    cuff: () => loft([[-6.4, 0, 5.2, 5.2], [-4.5, 0, 5.7, 5.7], [-1, 0, 5.6, 5.6], [3.6, 0, 4.4, 4.4]], { fold: 0.3, seed: 4 }),
    forearm: () => loft([[-18.5, 0, 2.7, 2.2], [-14, 0, 2.9, 2.6], [-8, 0, 4, 3.8], [-3, 0, 4.4, 4.2], [1, 0, 4, 4]]),
    palm: () => loft([[-7, 0.2, 1.8, 3.4], [-4.5, 0.2, 2.1, 4.2], [-1.5, 0, 2.2, 3.8], [1.5, 0, 2.3, 2.5]]),
    finger: () => finger(0, 1.12),
    thumb: () => sweep([[-1.6, -1, 3.4], [-0.2, -2.2, 4.6], [1.8, -3.6, 4.3], [3, -5, 3]], 1.15, 1.15, { axis: [0, -4, 0] }),
    thigh: () => loft([[-23, 0, 7, 7.2], [-15, 0, 7.4, 7.8], [-6, 0, 8.6, 9.2], [2, 0, 8.4, 9.4], [6, 0, 5, 6]], { fold: 0.3, seed: 3 }),
    shin: () => loft([[-17.5, 0, 6.8, 7.3], [-15, 0, 6.6, 7], [-8, -0.6, 6.4, 7], [-2, 0, 6.9, 7.2], [3.5, 0, 5.6, 6]], { fold: 0.5, seed: 5 }),
    hem: () => loft([[-19.4, 0, 7.2, 7.7], [-18.9, 0, 7.5, 8], [-16.6, 0, 7.4, 7.9], [-15.9, 0, 6.6, 7.1]], { rows: 14, fold: 0.15 }),
    shoe: () => shoe(0, 1.4, null),
    sole: () => shoe(0.55, 0, 1.9),
    shaft: () => loft([[3, -1.5, 4.6, 5.4], [7, -1.7, 4.8, 5.6], [12, -1.5, 5.1, 5.6]]),
    moustache: () => sweep([[0.2, -3.9, 10.9], [2.3, -4.2, 10.9], [4.6, -5.6, 9.6], [6.2, -7.8, 7.6]], 1.25, 1, { axis: [0, -4, 0], tip: 0.35 }),
    brow: () => sweep([[1.5, 3.3, 9.7], [3.3, 4.3, 9.5], [5.4, 4.6, 8.2], [6.9, 3.6, 6.6]], 0.85, 0.7, { axis: [0, 0, 0], tip: 0.5 }),
    lid: () => sweep([[1.3, 1.1, 8.7], [2.3, 2.15, 9.1], [3.7, 2.35, 8.8], [5.1, 1.2, 7.6]], 0.55, 0.5, { axis: [3.3, 1.2, 5] }),
    ear: () => loft([[-3.2, 0, 0.7, 1], [-1.4, 0.2, 1, 1.5], [1.2, 0, 1.2, 2.2], [3, -0.3, 0.8, 1.6]]),
    neck: () => loft([[-22, -1.5, 6.4, 6], [-14, -1, 5.4, 5.4], [-6, -0.4, 5.6, 6]]),
    tine: () => sweep([[0, 0, 0], [0.5, 4, 0.8], [1, 9, 1.1], [1, 17, 0.4], [1, 26, -0.9]], 0.75, 0.75, { axis: [40, 0, 0], tip: 0.4 }),
    yoke: () => sweep([[-8.4, 1.6, 0], [-7.5, 0.4, 0], [-3, -0.8, 0], [3, -0.8, 0], [7.5, 0.4, 0], [8.4, 1.6, 0]], 0.95, 0.95, { axis: [0, 60, 0.1] }),
  };
  const points = {}, pointsOf = name => points[name] || (points[name] = new Float32Array(SHAPES[name]()));

  /* ---------- Aufbau ---------- */
  // Übersetzt die Grafikprogramme. Der Browser macht das nebenher, solange niemand nach dem Ergebnis fragt.
  function compile() {
    const shader = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const link = (vertex, fragment) => {
      const p = gl.createProgram();
      gl.attachShader(p, shader(gl.VERTEX_SHADER, vertex));
      gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fragment));
      gl.bindAttribLocation(p, 0, 'pos');
      gl.bindAttribLocation(p, 1, 'nor');
      gl.linkProgram(p);
      return p;
    };
    // 1. Durchgang: Entfernung zur Sonne, daraus entstehen die Schatten
    shadowProg = link(`
      attribute vec3 pos; uniform mat4 model, sun; varying float d;
      void main() { gl_Position = sun * model * vec4(pos, 1.0); d = gl_Position.z * 0.5 + 0.5; }`, `
      precision highp float; varying float d;
      void main() { vec4 e = fract(d * vec4(1.0, 255.0, 65025.0, 16581375.0)); gl_FragColor = e - e.yzww * vec4(1.0 / 255.0, 1.0 / 255.0, 1.0 / 255.0, 0.0); }`);
    // 2. Durchgang: Stoffe, Haut und Licht
    prog = link(`
      precision highp float;
      attribute vec3 pos; attribute vec3 nor;
      uniform mat4 model, view, sun; uniform vec3 size;
      varying vec3 n, p, q, lit;
      void main() {
        q = pos * size;
        n = mat3(model) * (nor / (size * size));
        p = pos;
        vec4 world = model * vec4(pos, 1.0);
        lit = (sun * world).xyz * 0.5 + 0.5;
        gl_Position = view * world;
      }`, `
      precision highp float;
      uniform mat4 model; uniform vec3 color, tint, eye; uniform float mat, flash, shadows; uniform vec2 grain; uniform sampler2D depth, clouds;
      varying vec3 n, p, q, lit;
      // Räumliches Rauschen aus einer Textur: rot und grün sind zwei übereinanderliegende Schichten
      float noise(vec3 v) {
        vec3 i = floor(v), f = fract(v);
        f = f * f * (3.0 - 2.0 * f);
        vec2 two = texture2D(clouds, (i.xy + vec2(37.0, 17.0) * i.z + f.xy + 0.5) / 256.0).rg;
        return mix(two.r, two.g, f.z);
      }
      float fbm(vec3 v) { return noise(v) * 0.55 + noise(v * 2.1 + 5.0) * 0.3 + noise(v * 4.3 + 9.0) * 0.15; }
      bool is(float m) { return abs(mat - m) < 0.5; }
      float band(float x, float a, float b) { return smoothstep(a - 0.05, a + 0.03, x) * (1.0 - smoothstep(b - 0.03, b + 0.05, x)); }
      // Oberflächenrelief je Stoff
      float relief(vec3 v) {
        if (is(1.0)) return noise(v * 1.3) * 0.5 + noise(v * 0.42) * 1.6;                                   // Haut
        if (is(2.0) || is(3.0)) return noise(vec3(v.x * 0.35, v.y * 0.55, v.z * 0.35)) * 2.2 + noise(v * 1.4) * 0.35;  // Stoff
        if (is(4.0)) return fbm(v * 0.9) * 1.3;                                                                // Leder
        if (is(5.0)) return sin(length(v.xz) * 4.2 + v.y * 2.4) * 0.35 + noise(vec3(atan(v.x, v.z) * 26.0, length(v.xz) * 1.4, v.y)) * 0.5;  // Stroh
        if (is(6.0)) return noise(vec3(v.x * 2.6, v.y * 0.5, v.z * 2.6)) * 1.7;                              // Haar
        if (is(7.0)) return noise(vec3(v.x * 3.0, v.y * 0.16, v.z * 3.0)) * 0.8;                             // Holz
        if (is(0.0)) return noise(v * grain.y * 1.6) * grain.x * 0.35;
        return noise(v * 2.0) * 0.1;
      }
      float shadow(vec3 N, vec3 L) {
        if (shadows < 0.5) return 1.0;
        float free = 0.0, bias = 0.004 + 0.01 * (1.0 - max(dot(N, L), 0.0));
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
          vec4 e = texture2D(depth, lit.xy + vec2(float(i), float(j)) * 0.0022);
          free += lit.z - bias < dot(e, vec4(1.0, 1.0 / 255.0, 1.0 / 65025.0, 1.0 / 16581375.0)) ? 1.0 : 0.0;
        }
        return free / 9.0;
      }
      void main() {
        vec3 N = normalize(n), L = normalize(vec3(-0.5, 0.85, 0.65));
        if (dot(N, eye) < 0.0) N = -N;
        float h = relief(q), e = 0.22;
        vec3 bump = vec3(relief(q + vec3(e, 0, 0)) - h, relief(q + vec3(0, e, 0)) - h, relief(q + vec3(0, 0, e)) - h) / e;
        N = normalize(N - normalize(mat3(model)[1]) * bump.y * 0.4 - normalize(mat3(model)[0]) * bump.x * 0.4 - normalize(mat3(model)[2]) * bump.z * 0.4);
        vec3 c = pow(color, vec3(2.2)), t = pow(tint, vec3(2.2));
        float gloss = 20.0, spec = 0.08, wrap = 0.0, dirt = fbm(q * 0.22 + 3.0);
        if (is(1.0)) {                                    // Haut: Flecken, Röte, wettergegerbt
          c = mix(c, t, smoothstep(0.4, 0.75, noise(q * 0.5)) * 0.45);
          c *= 0.9 + 0.2 * noise(q * 2.6);
          gloss = 16.0; spec = 0.13; wrap = 0.28;
        } else if (is(2.0)) {                             // Flanellhemd, kariert
          float a = atan(q.x, q.z), u = fract(a * (length(q.xz) > 8.5 ? 2.3873 : 0.9549) + 0.1), w = fract(q.y / 7.0);
          float across = band(u, 0.0, 0.42), along = band(w, 0.0, 0.42);
          c = mix(c, t, across * 0.55);
          c = mix(c, t, along * 0.55);
          float thin = max(band(u, 0.66, 0.73), band(w, 0.66, 0.73));
          c = mix(c, vec3(0.6, 0.47, 0.25), thin * 0.5);
          c *= 0.86 + 0.28 * noise(q * vec3(5.0, 1.5, 5.0));
          spec = 0.02; wrap = 0.12;
        } else if (is(3.0)) {                             // Jeans: ausgeblichen, Köpergewebe, Schmutz
          c = mix(c, t, smoothstep(0.3, 0.8, fbm(q * vec3(0.55, 0.16, 0.55))) * 0.38);
          c *= 0.82 + 0.3 * noise(vec3((q.x + q.y) * 3.2, (q.y - q.x) * 0.9, q.z * 3.0));
          c = mix(c, vec3(0.16, 0.1, 0.055), smoothstep(0.52, 0.8, dirt) * 0.4);
          spec = 0.03; wrap = 0.08;
        } else if (is(4.0)) {                             // Leder, abgewetzt und staubig
          c = mix(c, t, smoothstep(0.45, 0.8, fbm(q * 0.8)) * 0.6);
          c = mix(c, vec3(0.3, 0.2, 0.12), smoothstep(0.45, 0.75, dirt) * 0.5);
          gloss = 26.0; spec = 0.16;
        } else if (is(5.0)) {                             // geflochtenes Stroh
          float ring = sin(length(q.xz) * 4.2 + q.y * 2.4), stalk = noise(vec3(atan(q.x, q.z) * 26.0, length(q.xz) * 1.4, q.y));
          c = mix(c, t, 0.5 - 0.3 * ring) * (0.62 + 0.6 * stalk);
          spec = 0.1;
        } else if (is(6.0)) {                             // Haar, einzelne Strähnen, erstes Grau
          float s = noise(vec3(q.x * 2.6, q.y * 0.5, q.z * 2.6));
          c = mix(c * 0.5, c * 1.5, s);
          c = mix(c, t, smoothstep(0.66, 0.8, noise(vec3(q.x * 1.1 + 7.0, q.y * 0.22, q.z * 1.1))) * 0.38);
          gloss = 18.0; spec = 0.12;
        } else if (is(7.0)) {                             // Holz mit Maserung
          float s = noise(vec3(q.x * 3.0, q.y * 0.16, q.z * 3.0));
          c = mix(c * 0.6, c * 1.25, s);
          spec = 0.1;
        } else if (is(8.0)) {                             // geschmiedeter Stahl mit Rost
          c = mix(c, t, smoothstep(0.5, 0.72, fbm(q * 0.7)) * 0.75);
          gloss = 40.0; spec = 0.75;
        } else if (is(9.0)) {                             // Auge: Weiß, Iris, Pupille
          float d = length(p.xy - vec2(0.0, -0.05));
          c = mix(vec3(0.72, 0.66, 0.6), t, 1.0 - smoothstep(0.5, 0.56, d));
          c *= smoothstep(0.2, 0.27, d) * 0.97 + 0.03;
          c *= 1.0 - 0.5 * band(d, 0.46, 0.55);
          gloss = 90.0; spec = 1.2;
        } else {                                          // Gemüse und Erde
          float g = noise(q * grain.y) * 0.6 + noise(q * grain.y * 2.7) * 0.4;
          c = mix(c, t, clamp(g * g * grain.x * 2.0, 0.0, 1.0));
          spec = 0.14; gloss = 30.0;
        }
        float raw = dot(N, L), free = shadow(N, L), diff = max(raw, 0.0) * free;
        vec3 soft = wrap * vec3(1.0, 0.42, 0.28) * smoothstep(-wrap * 1.4, 0.35, raw) * (1.0 - diff) * (0.35 + 0.65 * free);   // Licht dringt in die Haut
        vec3 sky = mix(vec3(0.17, 0.14, 0.13), vec3(0.4, 0.46, 0.58), N.y * 0.5 + 0.5);
        float cavity = 0.72 + 0.28 * clamp(h * 0.7, 0.0, 1.0);
        vec3 o = c * (sky * cavity + vec3(1.5, 1.38, 1.18) * diff + soft * 0.7);
        o += spec * pow(max(dot(N, normalize(L + eye)), 0.0), gloss) * free * vec3(1.0, 0.95, 0.85);
        o += pow(1.0 - max(dot(N, eye), 0.0), 3.5) * 0.07 * vec3(0.5, 0.65, 1.0);
        o = pow(o / (1.0 + o * 0.22), vec3(1.0 / 2.2));
        gl_FragColor = vec4(mix(o, vec3(1.0, 0.3, 0.3), flash), 1.0);
      }`);
  }

  function setup() {
    if (!prog) compile();
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS) || !gl.getProgramParameter(shadowProg, gl.LINK_STATUS)) return false;

    loc = {};
    for (const u of ['model', 'view', 'sun', 'size', 'color', 'tint', 'grain', 'eye', 'mat', 'flash', 'shadows', 'depth', 'clouds']) loc[u] = gl.getUniformLocation(prog, u);
    shadowLoc = { model: gl.getUniformLocation(shadowProg, 'model'), sun: gl.getUniformLocation(shadowProg, 'sun') };
    const map = gl.createTexture(), zed = gl.createRenderbuffer();
    gl.bindTexture(gl.TEXTURE_2D, map);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SHADOW, SHADOW, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const dots = new Uint8Array(256 * 256 * 4), layer = Array.from({ length: 65536 }, () => Math.random() * 256);
    for (let i = 0; i < 65536; i++) {
      dots[i * 4] = layer[i];
      dots[i * 4 + 1] = layer[((i >> 8) + 17 & 255) * 256 + (i + 37 & 255)];
      dots[i * 4 + 3] = 255;
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, dots);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.activeTexture(gl.TEXTURE0);
    shadowMap = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowMap);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, map, 0);
    gl.bindRenderbuffer(gl.RENDERBUFFER, zed);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, SHADOW, SHADOW);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, zed);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    meshes = {};
    for (const name in SHAPES) {
      const buffer = gl.createBuffer(), data = pointsOf(name);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      meshes[name] = { buffer, count: data.length / 6 };
    }
    return true;
  }

  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  // Stoffe: Art der Oberfläche (siehe Shader), Grundfarbe, zweite Farbe
  const STUFF = {};
  for (const [name, [mat, color, tint]] of Object.entries({
    skin: [1, '#d59a72', '#b5603f'], nose: [1, '#d28a68', '#a8452f'], lip: [1, '#a8544a', '#7c2f2a'],
    shirt: [2, '#b3261f', '#2a1214'], jeans: [3, '#3d5f8c', '#7f9cbd'], stitch: [3, '#34537d', '#5f7da3'],
    boot: [4, '#5a3820', '#2c1a0e'], sole: [4, '#241811', '#12100e'], band: [4, '#5e2420', '#2c100e'],
    straw: [5, '#dcb766', '#96702c'], hair: [6, '#7a4a28', '#b9ab9c'], wood: [7, '#9a7146', '#5c3c1e'],
    steel: [8, '#8d959c', '#6b3b20'], brass: [8, '#c89a3c', '#7d5a1e'], eye: [9, '#ffffff', '#4f7f9a'] })) STUFF[name] = { mat, color: rgb(color), tint: rgb(tint) };

  // Alle Teile sammeln, denn sie werden zweimal gezeichnet: erst für die Schatten, dann sichtbar
  let queue = [];
  function part(mesh, base, at, size, color, turn, straw = 0, tint = null, grain = [0.45, 0.9]) {
    let m = mul(base, move(...at));
    if (turn) m = mul(m, turn);
    const stuff = STUFF[color] || { mat: 0, color, tint: tint || color.map(v => v * 0.62) };
    queue.push({ mesh: meshes[mesh], model: mul(m, scale(...size)), size, stuff, grain });
  }
  const ONE = [1, 1, 1], NONE = [0, 0, 0], put = (mesh, base, stuff, turn) => part(mesh, base, NONE, ONE, stuff, turn);
  const FLIP = scale(-1, 1, 1);

  const feed = ({ buffer, count }) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.drawArrays(gl.TRIANGLES, 0, count);
  };
  // Blick der Sonne auf den Bauern
  const SUN = chain(scale(1 / 95, 1 / 95, -1 / 160), rotX(Math.atan2(0.85, Math.hypot(0.5, 0.65))), rotY(Math.atan2(0.5, 0.65)), move(0, -62, 0));
  function flush(size, shadows) {
    if (shadows) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadowMap);
      gl.viewport(0, 0, SHADOW, SHADOW);
      gl.clearColor(1, 1, 1, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(shadowProg);
      gl.uniformMatrix4fv(shadowLoc.sun, false, SUN);
      for (const q of queue) {
        gl.uniformMatrix4fv(shadowLoc.model, false, q.model);
        feed(q.mesh);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, size, size);
      gl.clearColor(0, 0, 0, 0);
      gl.useProgram(prog);
    }
    gl.uniform1f(loc.shadows, shadows ? 1 : 0);
    gl.uniform1i(loc.depth, 0);
    gl.uniform1i(loc.clouds, 1);
    gl.uniformMatrix4fv(loc.sun, false, SUN);
    for (const q of queue) {
      gl.uniformMatrix4fv(loc.model, false, q.model);
      gl.uniform3fv(loc.size, q.size);
      gl.uniform3fv(loc.color, q.stuff.color);
      gl.uniform3fv(loc.tint, q.stuff.tint);
      gl.uniform1f(loc.mat, q.stuff.mat);
      gl.uniform2fv(loc.grain, q.grain);
      feed(q.mesh);
    }
    queue = [];
  }

  function drawProp(base, kind) {
    if (kind === 'potato') {
      part('potato', base, [0, 0, 0], [1.2, 0.82, 0.88], rgb('#c79a5b'), null, 0, rgb('#6e4a22'), [0.9, 4.5]);
    } else if (kind === 'apple') {
      part('apple', base, [0, 0, 0], [0.95, 0.9, 0.95], rgb('#c4182a'), null, 0, rgb('#dc7a35'), [0.42, 1.7]);
      part('tube', base, [0.03, 0.85, 0], [0.05, 0.26, 0.05], rgb('#5b3a1c'), rotZ(-0.2));
      part('ball', base, [0.3, 0.98, 0], [0.32, 0.05, 0.16], rgb('#5a9a35'), rotZ(0.35));
    } else if (kind === 'carrot') {
      part('carrot', base, [0, 0, 0], [1, 1.1, 1], rgb('#f0801e'), null, 0, rgb('#b34e0c'), [0.6, 6]);
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9;
        part('ball', chain(base, move(0, 1, 0), rotY(a), rotZ(0.12 + (i % 3) * 0.2)), [0, 0.42, 0], [0.09, 0.5, 0.05], rgb(i % 2 ? '#4f8f2f' : '#6db043'));
      }
    } else {
      part('dirt', base, [0, 0, 0], [1.05, 0.95, 1], rgb('#7b5330'), null, 0, rgb('#33200f'), [1.1, 5]);
      part('dirt', base, [0.55, 0.45, 0.4], [0.45, 0.42, 0.45], rgb('#8a6038'), rotX(1), 0, rgb('#3a2613'), [1.1, 7]);
      part('dirt', base, [-0.6, -0.35, 0.45], [0.42, 0.4, 0.4], rgb('#6b4627'), rotY(2), 0, rgb('#2c1b0c'), [1.1, 7]);
      part('potato', base, [0.1, -0.5, 0.75], [0.26, 0.2, 0.22], rgb('#9a9388'), null, 0, rgb('#5d574f'), [0.8, 9]);
      part('potato', base, [-0.45, 0.6, 0.45], [0.2, 0.16, 0.18], rgb('#8b857b'), null, 0, rgb('#5d574f'), [0.8, 9]);
    }
  }

  function begin(size, view) {
    if (!gl || lost) return false;
    if (!ready) {
      if (!setup()) { lost = true; return false; }
      ready = true;
    }
    gl.viewport(0, 0, size, size);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(prog);
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.uniformMatrix4fv(loc.view, false, view);
    gl.uniform3f(loc.eye, 0, Math.sin(PITCH), Math.cos(PITCH));
    return true;
  }

  // Wurfgeschosse taumeln: je Sorte 24 Drehbilder, die beim ersten Gebrauch entstehen
  const FRAMES = 24, PROP = 160, props = {};
  function prop(kind, turn) {
    const i = ((Math.floor(turn / (Math.PI * 2) * FRAMES) % FRAMES) + FRAMES) % FRAMES;
    const set = props[kind] || (props[kind] = []);
    if (set[i]) return set[i];
    if (!begin(PROP, chain(scale(0.52, 0.52, -0.2), rotX(PITCH)))) return null;
    gl.uniform1f(loc.flash, 0);
    drawProp(chain(rotZ(0.6), rotX(i / FRAMES * Math.PI * 2), rotZ(0.5)), kind);
    flush(PROP, false);
    const c = document.createElement('canvas');
    c.width = c.height = PROP;
    c.getContext('2d').drawImage(canvas, 0, SIZE - PROP, PROP, PROP, 0, 0, PROP, PROP);
    return (set[i] = c);
  }

  // Arm mit Karoärmel, aufgekrempelt, und Faust. bend = Beugung im Ellbogen. Gibt die Lage der Hand zurück.
  function arm(body, side, swing, bend, held) {
    const shoulder = chain(body, move(side * 16.4, 79, -0.5), rotZ(side * (side > 0 ? 0.3 : 0.19)), rotX(swing));
    put('sleeve', shoulder, 'shirt');
    const elbow = chain(shoulder, move(0, -18.5, 0), rotX(bend));
    put('cuff', elbow, 'shirt');
    put('forearm', elbow, 'skin');
    const hand = chain(elbow, move(0, -18.5, 0), side > 0 ? FLIP : move(0, 0, 0));
    part('palm', hand, [-1.6, 0, 0], ONE, 'skin');
    for (let i = 0; i < 4; i++) part('finger', hand, [0, 0, 2.9 - i * 1.95], [1, i === 3 ? 0.9 : 1, 1], 'skin');
    put('thumb', hand, 'skin');
    if (held) drawProp(chain(hand, move(0.5, -8.5, 1), scale(8, 8, 8)), held);
    return hand;
  }

  /* walk: Schrittphase (null = steht), throwing: 0..1 oder null, yaw: Blickrichtung (0 = zur Kamera) */
  function render({ yaw, walk, throwing, flash, held }) {
    const s = 2 / SPAN;
    if (!begin(SIZE, chain(scale(s, s, -1 / 300), rotX(PITCH), move(0, -MIDDLE, 0)))) return null;
    const step = walk === null ? 0 : Math.sin(walk), breath = Math.sin(performance.now() / 620) * 0.012;

    gl.uniform1f(loc.flash, flash);

    const root = chain(rotY(yaw), move(0, walk === null ? 0 : Math.abs(Math.cos(walk)) * 1.6 - 1, 0));

    // Beine: Das hintere Knie beugt sich beim Gehen
    for (const side of [-1, 1]) {
      const phase = walk === null ? 0 : walk + (side < 0 ? Math.PI : 0), swing = walk === null ? side * -0.05 : -Math.sin(phase) * 0.5;
      const lift = walk === null ? 0.06 : Math.max(0, Math.cos(phase)) * 0.75 + 0.08;
      const hip = chain(root, move(side * 7.6, 45, 0), rotZ(side * 0.05), rotX(swing));
      put('thigh', hip, 'jeans');
      const knee = chain(hip, move(0, -21.5, 0), rotX(lift));
      put('shin', knee, 'jeans');
      put('hem', knee, 'stitch');
      const foot = chain(knee, move(0, -23.2, 0), rotX(-(swing + lift) * 0.75), rotY(side * 0.16));
      put('shaft', foot, 'boot');
      put('shoe', foot, 'boot');
      put('sole', foot, 'sole');
      for (let i = 0; i < 3; i++) part('tube', foot, [0, 6.9 - i * 0.95, 1.4 + i * 1.75], [2.5, 0.32, 0.4], 'straw', chain(rotX(0.5), rotZ(Math.PI / 2), scale(0.13, 7.5, 1)));
    }

    // Körper wippt leicht mit
    const body = chain(root, rotZ(step * 0.035), rotX(throwing === null ? 0.05 + breath : -0.12 + throwing * 0.34));
    for (const m of ['waist', 'bib']) put(m, body, 'jeans');
    put('pocket', body, 'stitch');
    put('torso', body, 'shirt');
    put('collar', body, 'shirt');
    for (const side of [1, -1]) {
      put('strap', body, 'jeans', side < 0 ? FLIP : null);
      part('ball', body, [side * 7.3, 70.6, torsoFront(7.3, 70.6) + 1.7], [1.5, 1.5, 0.7], 'brass');
    }

    // Arme: rechts wirft er, links hält er die Mistgabel
    if (throwing === null) arm(body, -1, step * 0.5 + 0.05, -0.35, held);
    else arm(body, -1, -3.5 + throwing * 2.7, -1.15 + throwing * 0.95, held);
    const swing = -0.3 + step * 0.06, bend = -1.25;
    const fork = chain(arm(body, 1, swing, bend), move(0, -4, 0), rotX(-(swing + bend) - 0.05), rotZ(0.38));
    part('tube', fork, [0, -8, 0], [1.15, 49, 1.15], 'wood');
    part('taper', fork, [0, 42, 0], [1.6, 4.5, 1.6], 'steel');
    part('yoke', fork, [0, 46.5, 0], ONE, 'steel');
    for (const x of [-8.6, -3, 3, 8.6]) part('tine', fork, [x - Math.sign(x) * 0.9, x * x > 20 ? 47.6 : 46, 0], ONE, 'steel', x < 0 ? FLIP : null);

    // Kopf
    const head = chain(body, move(0, 99, 1.2), rotX(-0.14 + Math.abs(step) * 0.03), scale(1.2, 1.2, 1.2));
    put('neck', head, 'skin');
    put('face', head, 'skin');
    put('hair', head, 'hair');
    part('ball', head, [0, -5.5, 9.6], [2.3, 0.75, 0.9], 'lip');
    for (const side of [1, -1]) {
      const half = side < 0 ? chain(head, FLIP) : head;
      part('ball', half, [3.35, 1.25, 7], [1.95, 1.75, 1.75], 'eye');
      put('lid', half, 'nose');
      part('lid', half, [0.1, 1.25, 0.25], [1, -0.62, 0.97], 'nose');
      put('brow', half, 'hair');
      put('moustache', half, 'hair');
      part('ear', half, [9.2, 0.2, -0.6], ONE, 'nose', rotY(0.35));
    }

    // Strohhut
    const hat = chain(head, move(0, 7, -1.6), rotX(-0.3));
    put('hat', hat, 'straw');
    put('hatband', hat, 'band');
    flush(SIZE, true);
    return canvas;
  }

  // In der Lobby in kleinen Schritten vorbereiten, damit es nicht ruckelt, wenn der Bauer kommt
  function prepare() {
    if (!gl || lost) return;
    compile();
    const steps = [...Object.keys(SHAPES).map(name => () => pointsOf(name)), () => { if (!ready && !lost) ready = setup(); lost = lost || !ready; }];
    const next = () => { const step = steps.shift(); if (step) { step(); setTimeout(next, 30); } };
    setTimeout(next, 400);
  }

  return { render, prop, prepare, SPAN, footY: SPAN / 2 + MIDDLE * Math.cos(PITCH) };
})();
