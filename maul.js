'use strict';

/* Das Supermaul: zwei Kiefer mit krummen Fangzähnen, ein Schlund voller Zahnringe, gespaltene Zunge und glühende Augen.
   Kiefer und Schlund sind vorgezeichnet und werden beim Öffnen nur gedreht.
   Nutzt FX (effects.js) und zur Laufzeit clamp, rand, TAU, time und CFG aus game.js. */
const Maul = (() => {
  const U = 170;                       // Bildpunkte pro Maulgröße
  const HINGE = -0.38;                 // Kiefergelenk hinter der Mitte des Mauls
  const LEFT = 0.95, TOP = 0.62, WIDE = 2.6, HIGH = 1.85;      // Platz im Kieferbild rund um das Gelenk

  // Fester Zufall: Das Maul sieht nach jedem Laden gleich aus
  let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const between = (a, b) => a + rnd() * (b - a);

  const mix = (hex, other, k) => '#' + [1, 3, 5].map(i =>
    Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + parseInt(other.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

  /* ---------- Kiefer ---------- */
  // Gelenk bei (0, 0), Zahnreihe entlang der x-Achse, das Fleisch liegt bei y > 0
  function outline(x) {
    x.beginPath();
    x.moveTo(-0.62, -0.06);
    x.bezierCurveTo(-0.66, 0.4, -0.3, 0.86, 0.12, 0.93);
    x.bezierCurveTo(0.34, 1.03, 0.52, 0.96, 0.66, 0.86);         // Augenwulst
    x.bezierCurveTo(0.95, 0.8, 1.24, 0.5, 1.38, 0.13);
    x.quadraticCurveTo(1.44, -0.03, 1.33, -0.07);                // krumme Schnauze
    x.bezierCurveTo(1.15, 0.05, 0.95, 0.02, 0.8, 0.045);
    x.bezierCurveTo(0.55, 0.08, 0.3, 0.03, 0, -0.02);
    x.closePath();
  }
  function vein(x, px, py, angle, width, steps) {
    for (let i = 0; i < steps; i++) {
      const nx = px + Math.cos(angle) * 0.07, ny = py + Math.sin(angle) * 0.07;
      x.lineWidth = width;
      x.beginPath();
      x.moveTo(px, py);
      x.lineTo(nx, ny);
      x.stroke();
      px = nx;
      py = ny;
      angle += between(-0.55, 0.55);
      width *= 0.88;
      if (rnd() < 0.28 && steps > 3) vein(x, px, py, angle + between(0.5, 1) * (rnd() < 0.5 ? -1 : 1), width * 0.8, steps - i - 2);
    }
  }
  // Dünner, nach hinten gebogener Zahn. Unten fleckig, an der Spitze blutig.
  function fang(x, at, base, len, lean, bloody) {
    const tipX = at - len * lean, tipY = -len;
    const g = x.createLinearGradient(at, 0.03, tipX, tipY);
    g.addColorStop(0, '#4a2a14');
    g.addColorStop(0.2, '#a98a4e');
    g.addColorStop(0.55, '#e6dbb4');
    g.addColorStop(bloody ? 0.72 : 0.95, '#f6f0d8');
    g.addColorStop(1, bloody ? '#7d0712' : '#fffdf0');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(at - base, 0.05);
    x.quadraticCurveTo(at - base * 0.9 - len * lean * 0.15, -len * 0.55, tipX, tipY);
    x.quadraticCurveTo(at + base * 0.75 - len * lean * 0.1, -len * 0.5, at + base, 0.05);
    x.closePath();
    x.fill();
    x.strokeStyle = '#1c0a05cc';
    x.lineWidth = 0.011;
    x.stroke();
    x.strokeStyle = '#ffffff90';         // feuchte Kante
    x.lineWidth = 0.012;
    x.beginPath();
    x.moveTo(at + base * 0.3, -len * 0.12);
    x.quadraticCurveTo(at + base * 0.35 - len * lean * 0.1, -len * 0.5, tipX + base * 0.12, tipY * 0.82);
    x.stroke();
  }
  const EYES = [[0.4, 0.68, 0.15], [0.68, 0.61, 0.085], [0.15, 0.75, 0.075], [0.87, 0.5, 0.05]];

  function paintJaw(x, color, lower) {
    seed = lower ? 4211 : 977;
    const dark = mix(color, '#1a0008', 0.72), deep = mix(color, '#2a0010', 0.88);
    x.scale(U, U);
    x.translate(LEFT, TOP);
    x.lineJoin = x.lineCap = 'round';

    // Knochenstacheln am Hinterkopf, zeigen nach hinten
    for (const [px, py, a, len] of [[-0.5, 0.42, 2.75, 0.3], [-0.24, 0.72, 2.5, 0.36], [0.08, 0.9, 2.3, 0.3], [0.36, 0.97, 2.2, 0.2]]) {
      x.save();
      x.translate(px, py);
      x.rotate(a);
      const g = x.createLinearGradient(-0.05, 0, len, 0);
      g.addColorStop(0, deep);
      g.addColorStop(0.45, '#7a6248');
      g.addColorStop(1, '#efe4c4');
      x.fillStyle = g;
      x.strokeStyle = '#14060a';
      x.lineWidth = 0.014;
      x.beginPath();
      x.moveTo(-0.1, -0.09);
      x.quadraticCurveTo(len * 0.5, -0.05, len, 0.05);
      x.quadraticCurveTo(len * 0.4, 0.07, -0.1, 0.09);
      x.closePath();
      x.fill();
      x.stroke();
      x.restore();
    }

    // Haut: zum Hals hin in Wurmfarbe, nach außen und zum Maul hin dunkel und faulig
    outline(x);
    let g = x.createRadialGradient(0.05, 0.36, 0.05, 0.3, 0.36, 1.12);
    g.addColorStop(0, mix(color, '#4a0420', 0.12));
    g.addColorStop(0.32, mix(color, '#4a0420', 0.42));
    g.addColorStop(0.68, dark);
    g.addColorStop(1, deep);
    x.fillStyle = g;
    x.fill();
    x.save();
    x.clip();
    for (let i = 0; i < 90; i++) {       // Flecken und Poren
      x.fillStyle = rnd() < 0.55 ? '#1500082e' : '#ffd0dc1c';
      x.beginPath();
      x.ellipse(between(-0.65, 1.4), between(0, 1), between(0.01, 0.06), between(0.01, 0.035), between(0, 3), 0, 7);
      x.fill();
    }
    for (let i = 0; i < 6; i++) {        // Falten rund ums Maul
      const y = 0.16 + i * 0.065 + between(-0.02, 0.02), from = between(-0.2, 0.25), to = between(0.95, 1.32) - i * 0.05;
      for (const [shift, tone, width] of [[0, '#12000799', 0.02], [0.016, '#ffc4d838', 0.012]]) {
        x.strokeStyle = tone;
        x.lineWidth = width;
        x.beginPath();
        x.moveTo(from, y * 0.55 + shift);
        x.bezierCurveTo(from + 0.3, y + 0.06 + shift, to - 0.35, y + shift, to, y * 0.75 + shift);
        x.stroke();
      }
    }
    x.strokeStyle = '#3a0030b0';
    for (const [px, py, a] of [[-0.45, 0.15, 0.7], [-0.3, 0.5, 0.2], [0.05, 0.55, 0.1], [0.9, 0.35, -2.6]]) vein(x, px, py, a, 0.026, 9);
    g = x.createLinearGradient(0, 0.62, 0, 1.02);        // Schatten am Außenrand
    g.addColorStop(0, '#00000000');
    g.addColorStop(1, '#0a0004d0');
    x.fillStyle = g;
    x.fillRect(-0.7, 0.6, 2.2, 0.5);
    x.restore();
    x.save();
    x.beginPath();                       // ohne Rand am Gelenk, dort sitzt der Nacken darüber
    x.rect(-1, 0.06, 1, 2);
    x.rect(0, -1, 2, 3);
    x.clip();
    outline(x);
    x.strokeStyle = '#120006';
    x.lineWidth = 0.028;
    x.stroke();
    x.restore();

    // Offene Narbe quer über den Kiefer
    if (lower) {
      for (const [tone, width] of [['#16000a', 0.06], ['#8c0c1e', 0.03], ['#e2566080', 0.01]]) {
        x.strokeStyle = tone;
        x.lineWidth = width;
        x.beginPath();
        x.moveTo(0.93, 0.62);
        x.quadraticCurveTo(0.98, 0.4, 1.12, 0.22);
        x.stroke();
      }
    }

    // Eingesunkene Augenhöhlen mit Schlitzpupillen
    for (const [ex, ey, er] of EYES) {
      g = x.createRadialGradient(ex, ey, er * 0.6, ex, ey, er * 1.75);
      g.addColorStop(0, '#050002');
      g.addColorStop(0.55, '#0a0004e0');
      g.addColorStop(1, '#0a000400');
      x.fillStyle = g;
      x.fillRect(ex - er * 2, ey - er * 2, er * 4, er * 4);
      g = x.createRadialGradient(ex, ey, er * 0.1, ex, ey, er);
      g.addColorStop(0, '#fff3a0');
      g.addColorStop(0.35, '#ffb020');
      g.addColorStop(0.72, '#d92408');
      g.addColorStop(1, '#3a0204');
      x.fillStyle = g;
      x.beginPath();
      x.arc(ex, ey, er * 0.92, 0, 7);
      x.fill();
      x.fillStyle = '#060001';
      x.beginPath();
      x.ellipse(ex + er * 0.08, ey, er * 0.78, er * 0.17, -0.25, 0, 7);
      x.fill();
      x.fillStyle = '#ffffffd0';
      x.beginPath();
      x.arc(ex - er * 0.25, ey - er * 0.38, er * 0.12, 0, 7);
      x.fill();
      x.strokeStyle = '#0a0004';         // schweres, böses Lid
      x.lineWidth = er * 0.42;
      x.beginPath();
      x.moveTo(ex - er * 1.15, ey - er * 0.35);
      x.quadraticCurveTo(ex + er * 0.1, ey - er * 1.15, ex + er * 1.3, ey - er * 0.15);
      x.stroke();
    }

    // Hintere Reihe: kleine, dunkle Nadelzähne
    for (let at = 0.24; at < 1.2; at += 0.072) fang(x, at, 0.022, Math.min(0.2, at * 0.3) * between(0.6, 1.1), between(0.2, 0.6), false);

    // Zurückgezogenes, wundes Zahnfleisch
    const gum = (tone, width, wobble) => {
      x.strokeStyle = tone;
      x.lineWidth = width;
      x.beginPath();
      x.moveTo(0.08, 0.02);
      for (let at = 0.16; at < 1.33; at += 0.065) x.lineTo(at, 0.045 + between(-wobble, wobble));
      x.stroke();
    };
    gum('#1e0008', 0.15, 0.012);
    gum('#6e0a1c', 0.105, 0.018);
    gum('#b02238', 0.05, 0.02);
    gum('#ff9aa655', 0.014, 0.022);

    // Vordere Reihe: lange, ungleiche Fangzähne. Unten versetzt, damit sie beim Zubeißen ineinandergreifen.
    const sizes = lower ? [0.13, 0.22, 0.4, 0.2, 0.33, 0.46, 0.24, 0.36, 0.17] : [0.16, 0.3, 0.19, 0.44, 0.25, 0.34, 0.52, 0.22, 0.3];
    sizes.forEach((len, i) => {
      const at = (lower ? 0.29 : 0.23) + i * 0.122 + between(-0.015, 0.015);
      fang(x, at, 0.034 + len * 0.045, len, between(0.12, 0.5), len > 0.28);
      x.fillStyle = '#7e0a1e';           // Zahnfleisch schiebt sich über den Zahnansatz
      x.beginPath();
      x.ellipse(at, 0.052, 0.045 + len * 0.03, 0.032, 0, 0, 7);
      x.fill();
      x.fillStyle = '#ffb4bc60';
      x.beginPath();
      x.ellipse(at - 0.012, 0.043, 0.02, 0.007, 0, 0, 7);
      x.fill();
    });
    // Blut läuft vom Zahnfleisch über die Haut
    for (let i = 0; i < 9; i++) {
      const at = between(0.3, 1.2), len = between(0.05, 0.22);
      x.strokeStyle = '#6b0010b8';
      x.lineWidth = between(0.012, 0.028);
      x.beginPath();
      x.moveTo(at, 0.09);
      x.quadraticCurveTo(at + 0.02, 0.09 + len * 0.6, at - 0.02, 0.09 + len);
      x.stroke();
    }
  }

  // Nacken: verdeckt das Gelenk mit runzliger Haut und einem Rückgrat aus Knochenplatten
  function paintNape(x, color) {
    seed = 55;
    x.scale(U, U);
    x.translate(0.8, 0.6);
    const skin = mix(color, '#4a0420', 0.12);
    x.save();
    x.scale(1, 0.8);
    let g = x.createRadialGradient(-0.24, 0, 0.1, -0.24, 0, 0.52);
    g.addColorStop(0, skin);
    g.addColorStop(0.62, skin + 'f0');
    g.addColorStop(1, skin + '00');
    x.fillStyle = g;
    x.fillRect(-0.8, -0.75, 1.1, 1.5);
    x.restore();
    x.lineCap = 'round';
    for (let i = 0; i < 6; i++) {        // Runzeln
      const at = -0.5 + i * 0.1, h = between(0.16, 0.3);
      x.strokeStyle = '#2000105c';
      x.lineWidth = between(0.01, 0.022);
      x.beginPath();
      x.moveTo(at, -h);
      x.quadraticCurveTo(at + 0.09, between(-0.05, 0.05), at, h);
      x.stroke();
    }
    x.strokeStyle = '#3a003090';
    for (const a of [2.2, -2.2, 1.2, -1.2]) vein(x, -0.2, Math.sign(a) * 0.1, a, 0.02, 5);
    for (let i = 0; i < 5; i++) {
      const at = 0.06 - i * 0.14, size = 0.1 - Math.abs(i - 1.5) * 0.012;
      g = x.createLinearGradient(at, 0, at - size * 2.2, 0);
      g.addColorStop(0, '#4a3022');
      g.addColorStop(0.5, '#a08a66');
      g.addColorStop(1, '#f2e8ca');
      x.fillStyle = g;
      x.strokeStyle = '#14060a';
      x.lineWidth = 0.014;
      x.beginPath();
      x.moveTo(at, -size * 0.75);
      x.quadraticCurveTo(at - size * 0.8, -size * 0.6, at - size * 2.2, 0);
      x.quadraticCurveTo(at - size * 0.8, size * 0.6, at, size * 0.75);
      x.quadraticCurveTo(at + size * 0.3, 0, at, -size * 0.75);
      x.fill();
      x.stroke();
    }
  }

  /* ---------- Schlund ---------- */
  // Gelenk in der Mitte links, Fleischringe mit nach innen gerichteten Zähnen
  function paintThroat(x) {
    seed = 31;
    x.scale(U, U);
    x.translate(0.1, 1);
    let g = x.createRadialGradient(0.12, 0, 0.02, 0.12, 0, 1.4);
    [[0, '#000000'], [0.24, '#0a0003'], [0.48, '#3a0410'], [0.75, '#6d0f20'], [1, '#2c0610']].forEach(([at, c]) => g.addColorStop(at, c));
    x.fillStyle = g;
    x.fillRect(-0.1, -1, 1.7, 2);
    x.lineCap = 'round';
    for (const [d, count, len] of [[0.36, 9, 0.09], [0.55, 13, 0.13], [0.78, 17, 0.16], [1.03, 21, 0.17]]) {
      for (const [tone, width, shift] of [['#0d0004', 0.12, 0.03], ['#7e1426', 0.075, 0], ['#d8505f55', 0.018, -0.02]]) {
        x.strokeStyle = tone;
        x.lineWidth = width;
        x.beginPath();
        x.arc(0, 0, d + shift, -1.1, 1.1);
        x.stroke();
      }
      for (let i = 0; i < count; i++) {
        const a = -1 + 2 * (i + 0.5) / count + between(-0.03, 0.03), l = len * between(0.7, 1.2), w = 0.3 * d / count + 0.006;
        x.save();
        x.rotate(a);
        x.translate(d - 0.02, 0);
        g = x.createLinearGradient(0, 0, -l, 0);
        g.addColorStop(0, '#5a3a22');
        g.addColorStop(1, '#d9cba0');
        x.fillStyle = g;
        x.strokeStyle = '#0d0004';
        x.lineWidth = 0.008;
        x.beginPath();
        x.moveTo(0, -w);
        x.quadraticCurveTo(-l * 0.5, -w * 0.6, -l, between(-0.01, 0.01));
        x.quadraticCurveTo(-l * 0.5, w * 0.6, 0, w);
        x.closePath();
        x.fill();
        x.stroke();
        x.restore();
      }
    }
    g = x.createRadialGradient(0, 0, 0.05, 0, 0, 0.75);     // die Tiefe schluckt alles
    g.addColorStop(0, '#000000');
    g.addColorStop(0.35, '#000000d8');
    g.addColorStop(1, '#00000000');
    x.fillStyle = g;
    x.fillRect(-0.1, -1, 1.7, 2);
  }
  const PICS = FX.speedUp([
    FX.sprite(U * 1.7, U * 2, paintThroat),
    FX.sprite(64, 64, x => FX.blob(x, 32, 32, 32, '255,60,20', 1)),       // Glut in Schlund und Augen
  ]);

  // Je Farbe einmal zeichnen: [Oberkiefer, Unterkiefer, roter Umriss oben, unten, Nacken]
  const jaws = {};
  function jawsFor(color) {
    if (jaws[color]) return jaws[color];
    const paint = lower => FX.sprite(U * WIDE, U * HIGH, x => paintJaw(x, color, lower));
    const red = pic => FX.sprite(pic.width, pic.height, (x, w, h) => {
      x.drawImage(pic, 0, 0);
      x.globalCompositeOperation = 'source-in';
      x.fillStyle = '#ff0f2f';
      x.fillRect(0, 0, w, h);
    });
    const up = paint(false), down = paint(true);
    return jaws[color] = FX.speedUp([up, down, red(up), red(down), FX.sprite(U * 1.2, U * 1.2, x => paintNape(x, color))]);
  }
  jawsFor('#ff69b8');
  jawsFor('#ffc928');                  // GOATED

  /* ---------- Zeichnen ---------- */
  // Lange gespaltene Zunge, die sich windet
  function tongue(ctx, R, open) {
    const len = R * (1.28 + 0.12 * Math.sin(time * 3.3)) * clamp(open * 2.2, 0.25, 1), N = 12;
    const mid = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      mid.push([R * 0.16 + len * t, Math.sin(time * 6 - t * 5) * R * 0.11 * t * clamp(open * 1.8, 0, 1)]);
    }
    const width = t => R * (0.15 - 0.085 * t);
    const strip = (from, to, k, color, dy) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = from; i <= to; i++) ctx.lineTo(mid[i][0], mid[i][1] + dy - width(i / N) * k);
      for (let i = to; i >= from; i--) ctx.lineTo(mid[i][0], mid[i][1] + dy + width(i / N) * k);
      ctx.fill();
    };
    const split = 9, [sx, sy] = mid[split], lash = Math.sin(time * 11) * R * 0.05;
    for (const [grow, color] of [[1.35, '#16000a'], [1, '#7d1230']]) {
      strip(0, split, grow, color, 0);
      for (const side of [-1, 1]) {      // zwei Spitzen
        const w = width(0.75) * 0.62 * grow, y = sy + side * width(0.75) * 0.42;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(sx - R * 0.03, y - w);
        ctx.quadraticCurveTo(sx + len * 0.14, y + side * R * 0.02 - w * 0.5, sx + len * 0.27, y + side * R * 0.13 + lash);
        ctx.quadraticCurveTo(sx + len * 0.12, y + side * R * 0.05 + w, sx - R * 0.03, y + w);
        ctx.fill();
      }
    }
    strip(1, split, 0.5, '#b32a48', -R * 0.015);
    strip(1, split, 0.12, '#3d0418', 0);
    ctx.fillStyle = '#ffb9c470';         // nasse Warzen
    ctx.beginPath();
    for (let i = 2; i < split; i++) {
      for (const side of [-1, 1]) {
        const x = mid[i][0], y = mid[i][1] + side * width(i / N) * 0.55;
        ctx.moveTo(x + R * 0.013, y);
        ctx.arc(x, y, R * 0.013, 0, TAU);
      }
    }
    ctx.fill();
  }

  // Fäden zwischen den Kiefern, reißen beim Öffnen fast und hängen durch
  function strands(ctx, R, half, list, color, width) {
    ctx.strokeStyle = color;
    for (const [d, sag, k] of list) {
      const x = Math.cos(half) * R * d, y = Math.sin(half) * R * d;
      ctx.lineWidth = R * width * k;
      ctx.beginPath();
      ctx.moveTo(x, -y);
      ctx.quadraticCurveTo(x - R * sag, Math.sin(time * 4 + d * 9) * R * 0.05, x * 1.02, y);
      ctx.stroke();
    }
  }

  // Zeichnet das Maul der Größe R. (0, 0) ist seine Mitte, Blickrichtung +x. open = halber Öffnungswinkel, warn = 0 bis 1 Rest der Vorwarnung.
  function draw(ctx, R, color, open, warn) {
    const pics = jawsFor(color), half = open * 0.78, pulse = 0.5 + 0.5 * Math.sin(time * 4.5);
    const breath = 1 + Math.sin(time * 5) * 0.012;
    ctx.save();
    ctx.translate(HINGE * R, 0);
    ctx.lineCap = ctx.lineJoin = 'round';

    // Schlund
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-R * 0.05, 0);
    ctx.lineTo(Math.cos(half) * R * 1.3, -Math.sin(half) * R * 1.3);
    ctx.quadraticCurveTo(R * 1.02, 0, Math.cos(half) * R * 1.3, Math.sin(half) * R * 1.3);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(PICS[0], -0.1 * R, -R * breath, 1.7 * R, 2 * R * breath);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= 0.3 + 0.3 * pulse;
    ctx.drawImage(PICS[1], -R * 0.35, -R * 0.5, R, R);
    ctx.restore();

    strands(ctx, R, half, [[0.3, 0.03, 1], [0.42, 0.08, 0.7], [0.5, 0.05, 0.45]], '#5e0a1c', 0.05);      // Sehnen im Mundwinkel
    tongue(ctx, R, open);

    const shake = Math.sin(time * 37) * 0.012;               // die Kiefer zittern vor Gier
    const jaw = (pic, side) => {
      ctx.save();
      ctx.scale(1, side);
      ctx.rotate(half + shake * side);
      ctx.drawImage(pic, -LEFT * R, -TOP * R, WIDE * R, HIGH * R);
      ctx.restore();
    };
    jaw(pics[0], -1);
    jaw(pics[1], 1);
    ctx.drawImage(pics[4], -0.8 * R, -0.6 * R, 1.2 * R, 1.2 * R);

    if (open > 0.45) strands(ctx, R, half, [[0.72, 0.2, 1], [0.95, 0.3, 0.7], [1.13, 0.22, 0.5]], '#ffe3e36a', 0.016);     // Speichel

    // Glühende Augen
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= 0.45 + 0.35 * pulse;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(1, side);
      ctx.rotate(half);
      for (const [ex, ey, er] of EYES) ctx.drawImage(PICS[1], (ex - er * 2.2) * R, (ey - er * 2.2) * R, er * 4.4 * R, er * 4.4 * R);
      ctx.restore();
    }
    ctx.restore();

    // Vorwarnung: blinkt immer schneller rot
    if (warn > 0) {
      const gone = (1 - warn) * CFG.maulWarn;
      if (Math.floor(gone * (6 + gone * 6)) % 2 === 0) {
        ctx.globalAlpha *= 0.6;
        jaw(pics[2], -1);
        jaw(pics[3], 1);
      }
    }
    ctx.restore();
  }

  // Zeichnet weitere Farben nach und nach vor, damit es im Spiel nicht ruckelt
  const prepare = colors => colors.forEach((c, i) => setTimeout(jawsFor, 300 + i * 150, c));

  return { draw, prepare };
})();
