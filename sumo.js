'use strict';

/* Die Arena im Event „Sumo“: eine runde Plattform im Pokéball-Muster über einer tiefen Schlucht.
   Die Felswände bestehen aus Schichten, die nach unten hin kleiner und dunkler werden und sich beim Laufen
   gegeneinander verschieben, dadurch wirkt die Schlucht tief.
   Nutzt FX (effects.js) und Worms (worms.js), zur Laufzeit time, clamp und TAU aus game.js. */
const Sumo = (() => {
  const WIDE = 800;                    // Breite der Schlucht
  const DROP = 1.5;                    // so viele Sekunden fällt ein Wurm
  const RED = '#cf2130', WHITE = '#dfe3ea', BLACK = '#1b1c22';

  // Zackige Felskante mit Radius 1, jede Schicht etwas anders
  const edge = seed => {
    const path = new Path2D(), N = 220;
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2;
      const d = 1 + 0.012 * Math.sin(a * 9 + seed * 2) + 0.009 * Math.sin(a * 23 + seed * 5) + 0.007 * Math.sin(a * 61 + seed * 3) + (i % 2 ? 0.004 : -0.004);
      path.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    path.closePath();
    return path;
  };
  // k = Verkleinerung durch die Tiefe (1 = oben), dazu die Gesteinsfarbe
  const LAYERS = [[1, '#8a6242'], [0.93, '#5f412b'], [0.86, '#74513a'], [0.78, '#4a3226'], [0.7, '#573d30'], [0.61, '#352522'],
    [0.52, '#3b2b2c'], [0.43, '#211a22'], [0.34, '#15121b'], [0.25, '#08080f']].map(([k, color], i) => ({ k, color, path: edge(i + 1) }));
  const MIST = FX.sprite(128, 128, x => FX.blob(x, 64, 64, 64, '150,170,200', 0.5));

  function chasm(ctx, view, R) {
    const cx = (view.l + view.r) / 2, cy = (view.t + view.b) / 2;
    ctx.fillStyle = '#9c7350';                         // Hochebene auf der anderen Seite
    ctx.fillRect(view.l, view.t, view.r - view.l, view.b - view.t);
    LAYERS.forEach(({ k, color, path }, i) => {
      ctx.save();
      ctx.translate(cx * (1 - k), cy * (1 - k));
      ctx.scale(k * (R + WIDE), k * (R + WIDE));
      ctx.fillStyle = color;
      ctx.fill(path);
      ctx.lineWidth = 5 / (R + WIDE);                  // beleuchtete Felskante
      ctx.strokeStyle = i < 7 ? '#ffd9a02e' : '#8fa4d01a';
      ctx.stroke(path);
      ctx.restore();
      if (i !== 6 && i !== 8) return;
      for (let n = 0; n < 12; n++) {                   // Nebel zieht tief unten vorbei
        const a = n / 12 * TAU + time * (i === 6 ? 0.02 : -0.03), d = R + WIDE * (0.35 + 0.4 * ((n * 7) % 5) / 5), s = 520 * k;
        const x = cx + (Math.cos(a) * d - cx) * k, y = cy + (Math.sin(a) * d - cy) * k;
        ctx.globalAlpha = 0.35;
        ctx.drawImage(MIST, x - s, y - s * 0.7, s * 2, s * 1.4);
      }
      ctx.globalAlpha = 1;
    });
  }

  let shade = null, shadeR = 0;
  function shades(ctx, R) {
    if (shade && shadeR === R) return shade;
    const under = ctx.createRadialGradient(0, 0, R, 0, 0, R + 150);
    under.addColorStop(0, '#000d');
    under.addColorStop(1, '#0000');
    const light = ctx.createRadialGradient(-R * 0.35, -R * 0.45, R * 0.1, 0, 0, R);
    [[0, '#ffffff38'], [0.45, '#ffffff00'], [0.8, '#00000012'], [1, '#00000070']].forEach(([at, c]) => light.addColorStop(at, c));
    shadeR = R;
    return shade = { under, light };
  }
  const disc = (ctx, x, y, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };

  // Muster des Balls um (0, 0), auch für die Minikarte
  function ball(ctx, R) {
    disc(ctx, 0, 0, R, WHITE);
    ctx.fillStyle = RED;
    ctx.beginPath();
    ctx.arc(0, 0, R, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = BLACK;
    ctx.fillRect(-R * 0.999, -R * 0.05, R * 1.998, R * 0.1);
    disc(ctx, 0, 0, R * 0.2, BLACK);
    disc(ctx, 0, 0, R * 0.14, WHITE);
    disc(ctx, 0, 0, R * 0.105, '#8d939e');
    disc(ctx, 0, 0, R * 0.09, '#f3f5f8');
  }

  function platform(ctx, view, R) {
    const { under, light } = shades(ctx, R);
    disc(ctx, 0, 0, R + 150, under);                   // Schatten unter der Plattform
    disc(ctx, 0, 0, R + 9, '#0c0c10');
    ball(ctx, R);
    // Feine Punkte, damit man sieht, wie schnell man sich bewegt
    const size = 60, h = size * Math.sqrt(3) / 2;
    ctx.fillStyle = '#00000014';
    ctx.beginPath();
    for (let row = Math.floor(view.t / h); row * h < view.b + size; row++) {
      const shift = row % 2 ? size / 2 : 0;
      for (let col = Math.floor(view.l / size) - 1; col * size < view.r + size; col++) {
        const x = col * size + shift, y = row * h;
        if (x * x + y * y > (R - 16) ** 2) continue;
        ctx.moveTo(x + 13, y);
        ctx.arc(x, y, 13, 0, TAU);
      }
    }
    ctx.fill();
    disc(ctx, 0, 0, R, light);
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#ffffff8c';                     // helle Kante: hier geht es hinunter
    ctx.beginPath();
    ctx.arc(0, 0, R - 3.5, 0, TAU);
    ctx.stroke();
  }

  // Fällt: wird kleiner, dreht sich und verschwindet im Dunkeln
  function drawFall(ctx, f, view) {
    const t = clamp(f.drop / DROP, 0, 1), k = 1 / (1 + 5 * t * t), n = f.segs.length;
    const mx = f.segs.reduce((a, p) => a + p.x, 0) / n, my = f.segs.reduce((a, p) => a + p.y, 0) / n;
    const pull = (1 - k) * 0.25, px = mx + ((view.l + view.r) / 2 - mx) * pull, py = my + ((view.t + view.b) / 2 - my) * pull;
    const turn = f.spin * f.drop, c = Math.cos(turn) * k, s = Math.sin(turn) * k;
    const segs = f.segs.map(p => ({ x: px + (p.x - mx) * c - (p.y - my) * s, y: py + (p.x - mx) * s + (p.y - my) * c }));
    ctx.save();
    ctx.globalAlpha = 1 - t ** 3;
    Worms.body(ctx, segs, f.r * k, view, f.look);
    ctx.translate(segs[0].x, segs[0].y);
    ctx.rotate(f.angle + turn);
    Worms.head(ctx, f.r * k, f.angle + turn, f.look, { seed: f.seed });
    ctx.restore();
  }

  function draw(ctx, view, R, falls) {
    const far = Math.max(...[view.l, view.r].flatMap(x => [view.t, view.b].map(y => Math.hypot(x, y))));
    if (far > R - 10) {
      chasm(ctx, view, R);
      for (const f of falls) if (f.drop > 0) drawFall(ctx, f, view);
    }
    platform(ctx, view, R);
  }

  return { draw, drawFall, ball, DROP };
})();
