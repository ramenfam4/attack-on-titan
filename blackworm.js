'use strict';

/* Der schwarze Wurm: feuchte, gegliederte Haut, Kopf mit Grabzangen, Erdreich, Tunnel und bebender Boden.
   Das Licht kommt immer von oben links. Nutzt zur Laufzeit time, rand, clamp und TAU aus game.js. */
const BlackWorm = (() => {
  const LX = -0.6, LY = -0.8;                    // Richtung zum Licht
  const R = Math.random;
  const hash = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };   // fester Zufall
  const { sprite, blob, speedUp, CLOD } = FX;

  /* ================== Haut ================== */
  const BLACK = {
    rim: '#8493ac', groove: '#000000', wet: '255,255,255', bristle: '#a58a6ea0', saddle: '#9a6c78',
    tones: [[0, '#7f8da4'], [0.12, '#4b5463'], [0.34, '#2b303a'], [0.62, '#15181e'], [1, '#07080b']], bounce: '78,108,168',
  };
  const GOLD = {
    rim: '#5a3a00', groove: '#3c2200', wet: '255,253,240', bristle: '#7a5200', saddle: '#fff0b0',
    tones: [[0, '#fff2b0'], [0.14, '#ffd957'], [0.38, '#eab21a'], [0.66, '#b27a02'], [1, '#6b4300']], bounce: '255,190,90',
  };

  /* Vorgezeichnete Körperringe. Spalten: Lichteinfall von -1 bis 1. Zeilen: matt, nass glänzend, Gürtel.
     Kopfseite ist rechts. Jeder Ring wird vom nächsten vorderen ein Stück überdeckt. */
  const COLS = 17, CW = 72, CH = 144, EDGE = 62, GAP = 0.55, UNIT = EDGE * GAP;    // UNIT = Abstand zweier Ringe im Bild
  const ringSheet = skin => sprite(COLS * CW, CH * 3, x => {
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < COLS; col++) {
        const lit = col / (COLS - 1) * 2 - 1, mid = CH / 2, back = 20;
        x.save();
        x.translate(col * CW, row * CH);
        x.beginPath();
        x.rect(0, 0, CW, CH);
        x.clip();
        const ring = shift => {                      // hinten gewölbt, an den Seiten leicht bauchig
          x.beginPath();
          x.moveTo(back + shift, mid - EDGE * 0.95);
          x.quadraticCurveTo(back + UNIT * 0.55 + shift, mid - EDGE * 1.06, back + UNIT * 1.15 + shift, mid - EDGE * 0.95);
          x.lineTo(CW, mid - EDGE * 0.93);
          x.lineTo(CW, mid + EDGE * 0.93);
          x.lineTo(back + UNIT * 1.15 + shift, mid + EDGE * 0.95);
          x.quadraticCurveTo(back + UNIT * 0.55 + shift, mid + EDGE * 1.06, back + shift, mid + EDGE * 0.95);
          x.quadraticCurveTo(back - 27 + shift, mid, back + shift, mid - EDGE * 0.95);
          x.closePath();
        };
        x.fillStyle = skin.groove;                   // Furche: weicher Schatten auf dem Ring dahinter
        for (const [shift, a] of [[-5, 0.22], [-3, 0.4], [-1.5, 0.75]]) {
          x.globalAlpha = a;
          ring(shift);
          x.fill();
        }
        x.globalAlpha = 1;
        // Rundung: heller Streifen dort, wo die Haut zum Licht zeigt
        const peak = mid + lit * EDGE * 0.56, far = EDGE * (1 + Math.abs(lit) * 0.56);
        const g = x.createLinearGradient(0, peak - far, 0, peak + far);
        for (const [at, c] of skin.tones) { g.addColorStop(0.5 - at / 2, c); g.addColorStop(0.5 + at / 2, c); }
        ring(0);
        x.fillStyle = g;
        x.fill();
        x.save();
        x.clip();
        if (row === 2) {
          x.globalAlpha = 0.2;
          x.fillStyle = skin.saddle;
          x.fillRect(0, 0, CW, CH);
          x.globalAlpha = 1;
        }
        // Gegenlicht vom Boden auf der Schattenseite
        const low = mid - Math.sign(lit || 1) * EDGE * 0.86, glow = x.createLinearGradient(0, low - 13, 0, low + 13);
        glow.addColorStop(0, `rgba(${skin.bounce},0)`);
        glow.addColorStop(0.5, `rgba(${skin.bounce},${0.4 * Math.abs(lit)})`);
        glow.addColorStop(1, `rgba(${skin.bounce},0)`);
        x.fillStyle = glow;
        x.fillRect(0, low - 13, CW, 26);
        // Der Ring ist auch in Laufrichtung gewölbt: vorn und hinten dunkler
        const h = x.createLinearGradient(back - 14, 0, back + UNIT * 1.2, 0);
        h.addColorStop(0, '#00000090');
        h.addColorStop(0.3, '#00000018');
        h.addColorStop(0.55, '#ffffff14');
        h.addColorStop(1, '#00000060');
        x.fillStyle = h;
        x.fillRect(0, 0, CW, CH);
        // Feine Längsfältchen
        for (let i = 0; i < 34; i++) {
          const y = mid + (R() * 2 - 1) * EDGE, l = 4 + R() * 12, sx = back - 6 + R() * UNIT;
          x.fillStyle = R() < 0.5 ? '#ffffff0c' : '#0000002a';
          x.fillRect(sx, y, l, 0.8 + R());
        }
        // Nasser Glanz
        const cx = back + UNIT * 0.36, wet = (ox, oy, rx, ry, a) => {
          x.save();
          x.translate(cx + ox, peak + oy);
          x.scale(rx, ry);
          const s = x.createRadialGradient(0, 0, 0, 0, 0, 1);
          s.addColorStop(0, `rgba(${skin.wet},${a})`);
          s.addColorStop(0.45, `rgba(${skin.wet},${a * 0.55})`);
          s.addColorStop(1, `rgba(${skin.wet},0)`);
          x.fillStyle = s;
          x.fillRect(-1, -1, 2, 2);
          x.restore();
        };
        wet(0, 0, 17, 25, row === 1 ? 0.34 : 0.2);
        wet(1, -2, row === 1 ? 12 : 8, row === 1 ? 7 : 4, row === 1 ? 0.95 : 0.4);
        if (row === 1) wet(-4, 13, 5, 3, 0.4);
        x.restore();
        // Heller Rand, damit sich Schwarz vom dunklen Boden abhebt
        x.strokeStyle = skin.rim;
        x.lineWidth = 3.4;
        x.globalAlpha = 0.85;
        x.beginPath();
        for (const side of [-1, 1]) {
          x.moveTo(back, mid + side * EDGE * 0.95);
          x.quadraticCurveTo(back + UNIT * 0.55, mid + side * EDGE * 1.06, back + UNIT * 1.15, mid + side * EDGE * 0.95);
        }
        x.stroke();
        x.restore();
      }
    }
  });
  const RINGS = speedUp([ringSheet(BLACK), ringSheet(GOLD)]);

  // Richtung, Lichteinfall und Breite an jedem Glied
  function slices(segs, r, taper = 4) {
    const n = segs.length, out = [];
    let tx = 1, ty = 0;
    for (let i = 0; i < n; i++) {
      const a = segs[Math.max(0, i - 1)], b = segs[Math.min(n - 1, i + 1)];
      const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy);
      if (d > 0.5) { tx = dx / d; ty = dy / d; }
      out.push({ x: segs[i].x, y: segs[i].y, tx, ty, lit: -ty * LX + tx * LY, still: d <= 0.5,
        w: r * Math.max(0.16, Math.sqrt(Math.min(1, (n - 1 - i) / taper))) });      // hinten spitz
    }
    return out;
  }

  // dirt: 0 = sauber, 1 = voller Erdkrümel
  function body(ctx, segs, r, view, { gold = false, dirt = 0 } = {}) {
    if (segs.length < 2) return;
    const skin = gold ? GOLD : BLACK, sheet = RINGS[gold ? 1 : 0], P = slices(segs, r), last = P.length - 1, alpha = ctx.globalAlpha;
    ctx.lineCap = ctx.lineJoin = 'round';

    // Feine Borsten an den Seiten, damit hält sich ein Wurm in der Erde fest
    ctx.beginPath();
    for (let i = 3; i < last - 3; i += 2) {
      const p = P[i];
      if (p.still) continue;
      for (const side of [-1, 1]) {
        const x = p.x - p.ty * p.w * side, y = p.y + p.tx * p.w * side;
        ctx.moveTo(x, y);
        ctx.lineTo(x - p.ty * side * r * 0.17 - p.tx * r * 0.14, y + p.tx * side * r * 0.17 - p.ty * r * 0.14);
      }
    }
    ctx.lineWidth = Math.max(0.8, r * 0.05);
    ctx.strokeStyle = skin.bristle;
    ctx.stroke();

    const m = r * 2, seen = p => p.x > view.l - m && p.x < view.r + m && p.y > view.t - m && p.y < view.b + m;
    // Vom Schwanz zum Kopf. Glieder, die noch im Loch übereinander liegen, entfallen.
    const k = r / EDGE, world = ctx.getTransform(), z = world.a;
    for (let i = last; i >= 0; i--) {
      const p = P[i];
      if ((p.still && i > 0) || !seen(p)) continue;
      const col = Math.round((p.lit + 1) / 2 * (COLS - 1)), high = CH * p.w / EDGE;
      const draw = row => ctx.drawImage(sheet, col * CW, row * CH, CW, CH, -28 * k, -high / 2, CW * k, high);
      ctx.setTransform(p.tx * z, p.ty * z, -p.ty * z, p.tx * z, p.x * z + world.e, p.y * z + world.f);
      draw(hash(i) > 0.66 ? 1 : 0);
      // Gürtel: das glatte, hellere Stück hinter dem Kopf eines echten Regenwurms
      if (last > 15 && i > 3 && i < 12) {
        ctx.globalAlpha = alpha * (1 - Math.abs(i - 7.5) / 4.5);
        draw(2);
        ctx.globalAlpha = alpha;
      }
    }
    ctx.setTransform(world);
    // Erdkrümel kleben an der feuchten Haut und fallen nach und nach ab
    for (let i = 1; dirt > 0 && i < last - 2; i++) {
      for (let k = 0; k < 3; k++) {
        const h = hash(i * 3 + k * 71);
        if (h > dirt * 0.4) continue;
        const p = P[i];
        if (p.still || !seen(p)) continue;
        const o = (hash(i * 5 + k * 13) * 2 - 1) * p.w * 0.88, size = r * (0.12 + hash(i * 7 + k) * 0.24);
        ctx.globalAlpha = alpha * Math.min(1, (dirt * 0.4 - h) * 8);
        ctx.drawImage(CLOD[(i + k * 3) % CLOD.length], p.x - p.ty * o - size, p.y + p.tx * o - size, size * 2, size * 2);
      }
    }
    ctx.globalAlpha = alpha;
  }

  // Kopf, gezeichnet im gedrehten Koordinatensystem mit Blick nach +x
  function head(ctx, r, angle, { gold = false, goated = false, seed = 0 } = {}) {
    const lx = LX * Math.cos(angle) + LY * Math.sin(angle), ly = LY * Math.cos(angle) - LX * Math.sin(angle);
    ctx.lineCap = ctx.lineJoin = 'round';

    // Grabzangen aus Horn, sie arbeiten beim Kriechen leicht
    if (!goated) {
      const bite = Math.sin(time * 6 + seed) * 0.06;
      for (const side of [-1, 1]) {
        const g = ctx.createLinearGradient(r * 0.95, 0, r * 1.8, 0);
        g.addColorStop(0, '#20140c');
        g.addColorStop(0.55, '#7a5230');
        g.addColorStop(1, '#e2c592');
        ctx.fillStyle = g;
        ctx.strokeStyle = '#120a05';
        ctx.lineWidth = Math.max(0.7, r * 0.045);
        ctx.beginPath();
        ctx.moveTo(r * 0.92, side * r * 0.62);
        ctx.quadraticCurveTo(r * 1.62, side * r * (0.78 + bite), r * 1.8, side * r * (0.12 + bite));
        ctx.quadraticCurveTo(r * 1.45, side * r * (0.44 + bite), r * 1.02, side * r * 0.26);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    const outline = () => {
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, -r * 0.98);
      ctx.bezierCurveTo(r * 0.2, -r * 1.24, r * 0.98, -r * 0.9, r * 1.24, -r * 0.34);
      ctx.quadraticCurveTo(r * 1.38, 0, r * 1.24, r * 0.34);
      ctx.bezierCurveTo(r * 0.98, r * 0.9, r * 0.2, r * 1.24, -r * 0.6, r * 0.98);
    };
    outline();
    const g = ctx.createRadialGradient(r * 0.25 + lx * r * 0.5, ly * r * 0.5, r * 0.04, r * 0.15, 0, r * 1.35);
    (gold ? [[0, '#fff3b8'], [0.2, '#ffd957'], [0.55, '#e0a512'], [1, '#6b4300']]
      : [[0, '#8793a6'], [0.13, '#4f5968'], [0.36, '#282d37'], [0.68, '#12141a'], [1, '#06070a']]).forEach(([at, c]) => g.addColorStop(at, c));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = gold ? '#5a3a00' : '#75849e';
    ctx.stroke();

    // Hautfalten
    ctx.lineWidth = Math.max(0.8, r * 0.07);
    ctx.strokeStyle = gold ? '#4a2a0090' : '#000000a0';
    ctx.beginPath();
    for (const [x, h, bend] of [[-0.42, 0.98, 0.3], [0.02, 1.04, 0.26], [0.98, 0.6, 0.2]]) {
      ctx.moveTo(r * x, -r * h);
      ctx.quadraticCurveTo(r * (x - bend), 0, r * x, r * h);
    }
    ctx.stroke();

    // Mundspalte
    ctx.fillStyle = gold ? '#5a2a10' : '#2a0d10';
    ctx.beginPath();
    ctx.ellipse(r * 1.17, 0, r * 0.09, r * 0.24, 0, 0, TAU);
    ctx.fill();

    // Augen mit Iris, Pupille und Spiegelung. Ab und zu blinzelt er.
    const blink = (time + seed * 1.7) % 4.6 < 0.13 ? 0.12 : 1;
    for (const side of [-1, 1]) {
      const ex = r * 0.5, ey = side * r * 0.56, er = r * 0.31;
      ctx.fillStyle = gold ? '#4a2a00' : '#020203';
      ctx.beginPath();
      ctx.ellipse(ex, ey, er * 1.22, er * 1.12, 0, 0, TAU);
      ctx.fill();
      const iris = ctx.createRadialGradient(ex + er * 0.1, ey, er * 0.1, ex, ey, er);
      (goated ? [[0, '#ff9a6a'], [0.45, '#ff2a1a'], [1, '#5a0000']] : [[0, '#fff0a0'], [0.4, '#ffb52a'], [0.8, '#b85a08'], [1, '#3a1600']])
        .forEach(([at, c]) => iris.addColorStop(at, c));
      ctx.fillStyle = iris;
      ctx.beginPath();
      ctx.ellipse(ex, ey, er, er * 0.94 * blink, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#050302';
      ctx.beginPath();
      ctx.ellipse(ex + er * 0.12, ey, er * 0.62, er * 0.24 * blink, 0, 0, TAU);
      ctx.fill();
      if (blink === 1) {
        ctx.fillStyle = '#ffffffe0';
        ctx.beginPath();
        ctx.arc(ex + lx * er * 0.45, ey + ly * er * 0.45, er * 0.17, 0, TAU);
        ctx.fill();
      }
    }

    // Nasser Glanz auf der Stirn
    ctx.fillStyle = '#ffffff';
    const alpha = ctx.globalAlpha;
    for (const [k, w, h, a] of [[0.36, 0.3, 0.13, 0.16], [0.4, 0.15, 0.055, 0.6]]) {
      ctx.globalAlpha = alpha * a;
      ctx.beginPath();
      ctx.ellipse(-r * 0.12 + lx * r * k, ly * r * k * 1.3, r * w, r * h, 0, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = alpha;
  }

  /* ================== Vorgezeichnete Erde ================== */
  // Kantiger Stein mit Bruchflächen und Sprenkeln
  const STONE = ['#9d958a', '#857d73', '#aa9c86', '#77736f', '#8f8069', '#6e6a68'].map(tone => sprite(96, 96, x => {
    const pts = [], n = 9;
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.283 + R() * 0.35, d = 27 + R() * 11;
      pts.push([48 + Math.cos(a) * d * 1.12, 48 + Math.sin(a) * d * 0.88]);
    }
    const shape = () => {
      x.beginPath();
      pts.forEach(([a, b], i) => {
        const [c, d] = pts[(i + 1) % n];
        if (!i) x.moveTo((a + pts[n - 1][0]) / 2, (b + pts[n - 1][1]) / 2);
        x.quadraticCurveTo(a, b, (a + c) / 2, (b + d) / 2);
      });
      x.closePath();
    };
    x.save();
    x.shadowColor = '#000c';
    x.shadowBlur = 9;
    x.shadowOffsetX = 4;
    x.shadowOffsetY = 6;
    x.fillStyle = tone;
    shape();
    x.fill();
    x.restore();
    shape();
    x.clip();
    for (let i = 0; i < 5; i++) {                    // Bruchflächen
      x.fillStyle = i % 2 ? '#ffffff1c' : '#00000026';
      x.beginPath();
      x.moveTo(20 + R() * 56, 20 + R() * 56);
      for (let k = 0; k < 3; k++) x.lineTo(R() * 96, R() * 96);
      x.fill();
    }
    for (let i = 0; i < 90; i++) {
      x.fillStyle = R() < 0.5 ? '#ffffff30' : '#00000038';
      x.fillRect(R() * 96, R() * 96, 1 + R() * 1.6, 1 + R() * 1.6);
    }
    const g = x.createRadialGradient(34, 30, 4, 50, 50, 46);
    g.addColorStop(0, '#fff6e058');
    g.addColorStop(0.45, '#00000000');
    g.addColorStop(1, '#0a0502e0');
    x.fillStyle = g;
    x.fillRect(0, 0, 96, 96);
  }));

  // Wurzel, die dünner wird und sich verzweigt
  const ROOT = [0, 1, 2, 3].map(() => sprite(320, 320, x => {
    const strands = [];
    const grow = (px, py, a, w, steps) => {
      const line = [[px, py, w]];
      for (let i = 0; i < steps && w > 0.5; i++) {
        a += (R() - 0.5) * 0.55;
        px += Math.cos(a) * 9;
        py += Math.sin(a) * 9;
        w *= 0.955;
        line.push([px, py, w]);
        if (R() < 0.17) grow(px, py, a + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.6), w * 0.55, steps * 0.5);
      }
      strands.push(line);
    };
    grow(50 + R() * 40, 20, 1 + R() * 0.7, 5.5, 34);
    x.lineCap = 'round';
    for (const [extra, ox, oy, color] of [[2.5, 2, 3, '#0a050299'], [0.6, 0, 0, '#4a3019'], [-0.6, -0.4, -0.5, '#94703f'], [-3, -1, -1.2, '#d0ac76']]) {
      x.strokeStyle = color;
      for (const line of strands) {
        for (let i = 1; i < line.length; i++) {
          const w = line[i][2] + extra;
          if (w < 0.3) continue;
          x.lineWidth = w;
          x.beginPath();
          x.moveTo(line[i - 1][0] + ox, line[i - 1][1] + oy);
          x.lineTo(line[i][0] + ox, line[i][1] + oy);
          x.stroke();
        }
      }
    }
  }));

  // Nahtlos wiederholbares Erdreich
  const SOIL = sprite(1024, 1024, (x, S) => {
    x.fillStyle = '#432c1a';
    x.fillRect(0, 0, S, S);
    const tiled = (px, py, r, paint) => {
      for (const dx of [-S, 0, S]) {
        for (const dy of [-S, 0, S]) {
          if (px + dx > -r && px + dx < S + r && py + dy > -r && py + dy < S + r) paint(px + dx, py + dy);
        }
      }
    };
    for (let i = 0; i < 70; i++) {
      const r = 60 + R() * 130, tone = ['26,15,8', '96,66,40', '58,38,22', '74,46,26', '34,24,18'][i % 5];
      tiled(R() * S, R() * S, r, (a, b) => blob(x, a, b, r, tone, 0.42));
    }
    for (let i = 0; i < 1500; i++) {                 // krümelige Struktur
      const r = 3 + R() * R() * 15, pic = CLOD[i % CLOD.length];
      x.globalAlpha = 0.25 + R() * 0.4;
      tiled(R() * S, R() * S, r, (a, b) => x.drawImage(pic, a - r, b - r, r * 2, r * 2));
    }
    x.globalAlpha = 1;
    for (let i = 0; i < 5200; i++) {
      x.fillStyle = ['#8a664250', '#1c100870', '#a5825848', '#2c1b0f80', '#c4a47a38'][i % 5];
      const s = 0.8 + R() * 1.8;
      x.fillRect(R() * S, R() * S, s, s);
    }
    for (let i = 0; i < 7; i++) {
      const pic = ROOT[i % 4];
      tiled(R() * S, R() * S, 170, (a, b) => x.drawImage(pic, a - 160, b - 160));
    }
    for (let i = 0; i < 46; i++) {
      const r = 7 + R() * R() * 30, pic = STONE[i % 6];
      tiled(R() * S, R() * S, r + 6, (a, b) => x.drawImage(pic, a - r, b - r, r * 2, r * 2));
    }
  });

  // Aufgeworfener Erdhaufen aus vielen Klumpen, außen flach und innen hoch
  const MOUND = speedUp([0, 1, 2].map(() => sprite(256, 256, x => {
    blob(x, 138, 142, 116, '6,3,1', 0.9);
    blob(x, 128, 128, 96, '88,58,33', 1);
    const clods = [];
    for (let i = 0; i < 230; i++) {
      const a = R() * 7, d = Math.pow(R(), 0.62) * 108;
      clods.push([d, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, (4 + R() * 12) * (1.15 - d / 150)]);
    }
    clods.sort((a, b) => b[0] - a[0]);
    clods.forEach(([, a, b, r], i) => x.drawImage(CLOD[i % CLOD.length], a - r, b - r, r * 2, r * 2));
    x.globalCompositeOperation = 'source-atop';      // der Haufen als Ganzes ist gewölbt
    const g = x.createRadialGradient(94, 84, 6, 134, 138, 116);
    g.addColorStop(0, '#ffe2b050');
    g.addColorStop(0.45, '#00000000');
    g.addColorStop(1, '#0a0502b0');
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 256);
  })));

  // Verzweigte Risse, die von der Mitte nach außen dünner werden
  const CRACKS = speedUp([0, 1].map(() => sprite(640, 640, x => {
    const lines = [];
    const split = (px, py, a, w) => {
      while (w > 0.7) {
        const len = 9 + R() * 17, turn = (R() - 0.5) * 1.15;
        const nx = px + Math.cos(a + turn) * len, ny = py + Math.sin(a + turn) * len;
        if (Math.hypot(nx - 320, ny - 320) > 312) return;
        lines.push([px, py, nx, ny, w]);
        px = nx;
        py = ny;
        w *= 0.925;
        if (R() < 0.13) split(px, py, a + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.7), w * 0.55);
      }
    };
    for (let i = 0; i < 8; i++) split(320, 320, i / 8 * 6.283 + (R() - 0.5) * 0.6, 10 + R() * 9);
    blob(x, 320, 320, 304, '40,24,12', 0.7);          // Erde wird locker und dunkel
    x.lineCap = 'round';
    // Bruchkante im Licht, Tiefe, dunkelster Kern
    for (const [k, extra, ox, oy, color] of [[1, 4, 0, 0, '#2a180c70'], [1, 0.6, 1.3, 1.7, '#8a643e'], [1, 0.6, 0, 0, '#050201']]) {
      x.strokeStyle = color;
      for (const [a, b, c, d, w] of lines) {
        x.lineWidth = w * k + extra;
        x.beginPath();
        x.moveTo(a + ox, b + oy);
        x.lineTo(c + ox, d + oy);
        x.stroke();
      }
    }
  })));

  const at = (ctx, pic, x, y, r) => ctx.drawImage(pic, x - r, y - r, r * 2, r * 2);

  // Dunkle Tiefe eines Lochs, in der der Körper verschwindet
  function shade(ctx, x, y, r) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, '#050201');
    g.addColorStop(0.6, '#070302e8');
    g.addColorStop(1, '#07030200');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }

  /* ================== Unter der Erde ================== */
  let pattern = null;
  function soil(ctx, view) {
    pattern = pattern || ctx.createPattern(SOIL, 'repeat');
    ctx.fillStyle = pattern;
    ctx.fillRect(view.l - 5, view.t - 5, view.r - view.l + 10, view.b - view.t + 10);
  }

  // Runder Gang: Die Wand zum Licht hin liegt im Schatten, die gegenüber wird angestrahlt
  function tunnel(ctx, path, r, view) {
    const line = (width, color, shift) => {
      ctx.beginPath();
      for (const p of path) ctx.lineTo(p.x - LX * r * shift, p.y - LY * r * shift);
      ctx.lineWidth = r * width;
      ctx.strokeStyle = color;
      ctx.stroke();
    };
    ctx.lineCap = ctx.lineJoin = 'round';
    line(4.1, '#1a0e0640', 0.1);
    line(3.5, '#1a0e0660', 0.05);
    line(3, '#0a0502', 0);
    line(2.7, '#1c1009', 0.12);
    line(2.3, '#2c1a0e', 0.27);
    line(1.8, '#3b2414', 0.42);
    line(1.1, '#4a2f1b', 0.56);
    line(1.9, '#170c06b0', 0);                      // Boden des Gangs

    // Abdrücke der Körperringe und lose Klumpen an beiden Kanten
    ctx.beginPath();
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i], d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d < 1) continue;
      const tx = (b.x - a.x) / d, ty = (b.y - a.y) / d;
      ctx.moveTo(b.x - ty * r * 1.36, b.y + tx * r * 1.36);
      ctx.quadraticCurveTo(b.x + tx * r * 0.5, b.y + ty * r * 0.5, b.x + ty * r * 1.36, b.y - tx * r * 1.36);
    }
    ctx.lineWidth = Math.max(1, r * 0.09);
    ctx.strokeStyle = '#05020170';
    ctx.stroke();
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i], d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d < 1) continue;
      if (b.x < view.l - 60 || b.x > view.r + 60 || b.y < view.t - 60 || b.y > view.b + 60) continue;
      const tx = (b.x - a.x) / d, ty = (b.y - a.y) / d;
      for (let k = 0; k < 4; k++) {
        const h = hash(i * 4 + k), side = k % 2 ? 1 : -1, off = r * (1.42 + h * 0.5) * side, along = (hash(i * 9 + k) - 0.5) * 16;
        const size = r * (0.14 + hash(i * 6 + k * 5) ** 2 * 0.42);
        at(ctx, CLOD[(i + k * 3) % CLOD.length], b.x - ty * off + tx * along, b.y + tx * off + ty * along, size);
      }
    }
  }

  // Lose Erde, die der Kopf vor sich herschiebt und die seitlich abrutscht
  function digging(ctx, h, r, angle) {
    const alpha = ctx.globalAlpha;
    for (let i = 0; i < 26; i++) {
      const t = (time * (1.3 + hash(i) * 0.9) + hash(i + 40)) % 1, side = i % 2 ? 1 : -1;
      const a = angle + side * (0.08 + hash(i + 80) * 0.5 + t * 1.3), d = r * (1.35 + hash(i + 120) * 0.45 + Math.sin(t * 3.14) * 0.3);
      const size = r * (0.1 + hash(i + 160) * 0.24);
      ctx.globalAlpha = alpha * Math.min(1, t * 6, (1 - t) * 3);
      at(ctx, CLOD[i % CLOD.length], h.x + Math.cos(a) * d, h.y + Math.sin(a) * d, size);
    }
    ctx.globalAlpha = alpha;
  }

  /* ================== Von oben gesehen ================== */
  // Bebender Boden: p läuft von 0 bis 1, dann bricht der Wurm heraus
  function quake(ctx, x, y, radius, p, seed) {
    const v = Math.abs(Math.floor(seed)), lift = radius * (0.2 + 0.36 * p);
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius * (0.25 + 0.73 * p), 0, TAU);
    ctx.clip();
    ctx.translate(x, y);
    ctx.rotate(v % 7);
    at(ctx, CRACKS[v % 2], 0, 0, radius);
    ctx.restore();

    at(ctx, MOUND[v % 3], x, y, lift);
    // Klumpen hüpfen im Takt des Bebens
    for (let i = 0; i < 20; i++) {
      const a = hash(i + v) * TAU, d = radius * (0.12 + hash(i + 30) * 0.72 * p), t = (time * (3 + hash(i) * 2) + hash(i + 9)) % 1;
      const jump = Math.sin(t * Math.PI) * 24 * p * hash(i + 60), size = 3 + hash(i + 90) * 8;
      const cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d;
      ctx.fillStyle = '#0005';
      ctx.beginPath();
      ctx.ellipse(cx + jump * 0.35, cy + size * 0.5, size * 0.8, size * 0.45, 0, 0, TAU);
      ctx.fill();
      at(ctx, CLOD[i % CLOD.length], cx, cy - jump, size);
    }
  }

  // Aufgewölbte Spur über einem Gegner, der gerade gräbt. Das alte Ende sinkt wieder ein.
  function trail(ctx, points, r) {
    const n = points.length;
    points.forEach((p, i) => {
      const k = (i + 1) / n;
      ctx.globalAlpha = Math.min(1, k * 1.3);
      at(ctx, MOUND[Math.abs(Math.floor(p.x + p.y)) % 3], p.x, p.y, r * (0.65 + 0.65 * k));
      for (let j = 0; j < 4; j++) {
        const a = hash(p.x + j) * TAU, d = r * (0.4 + hash(p.y + j) * 0.6) * (0.5 + 0.5 * k);
        at(ctx, CLOD[j * 2], p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, r * (0.12 + hash(p.x - j) * 0.2));
      }
    });
    ctx.globalAlpha = 1;
  }

  return { slices, body, head, shade, soil, tunnel, digging, quake, trail };
})();
