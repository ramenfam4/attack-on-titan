'use strict';

/* Zeichnet den Bauern als echtes 3D-Modell (WebGL, ohne Bibliothek).
   Farmer3D.render(...) liefert ein Canvas, das game.js ins Spielfeld malt,
   oder null, wenn der Browser kein WebGL kann. Dann zeichnet game.js die flache Version. */
const Farmer3D = (() => {
  const SIZE = 640;        // Auflösung des Bildes
  const SPAN = 200;        // so viele Modelleinheiten sind im Bild sichtbar
  const MIDDLE = 62;       // Modellhöhe in der Bildmitte
  const PITCH = 0.42;      // Kamera schaut schräg von oben

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
  let ready = false, lost = false, prog, loc, meshes;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; ready = false; });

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

  /* ---------- Aufbau ---------- */
  function setup() {
    const shader = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, `
      attribute vec3 pos; attribute vec3 nor;
      uniform mat4 model, view; uniform vec3 size;
      varying vec3 n, p, q;
      void main() {
        q = pos * size;
        n = mat3(model) * (nor / (size * size));
        p = pos;
        gl_Position = view * model * vec4(pos, 1.0);
      }`));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, `
      precision highp float;
      uniform vec3 color, tint, eye; uniform float straw, flash; uniform vec2 grain;
      varying vec3 n, p, q;
      float hash(vec3 v) { return fract(sin(dot(v, vec3(12.99, 78.23, 37.72))) * 43758.55); }
      float noise(vec3 v) {
        vec3 i = floor(v), f = fract(v);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
          mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
      }
      void main() {
        vec3 N = normalize(n), L = normalize(vec3(-0.5, 0.85, 0.65));
        float light = 0.42 + 0.68 * max(dot(N, L), 0.0) + 0.1 * max(dot(N, vec3(0.8, 0.0, 0.4)), 0.0);
        float shine = pow(max(dot(N, normalize(L + eye)), 0.0), 30.0) * 0.16;
        float rim = pow(1.0 - max(dot(N, eye), 0.0), 3.0) * 0.22;
        float g = noise(q * grain.y) * 0.6 + noise(q * grain.y * 2.7) * 0.4;
        vec3 c = mix(color, tint, clamp(g * g * grain.x * 2.0, 0.0, 1.0)) * (1.0 - straw * 0.14 * (0.5 + 0.5 * sin(length(p.xz) * 60.0 + p.y * 14.0)));
        c = c * light + shine + rim * vec3(0.55, 0.7, 1.0);
        gl_FragColor = vec4(mix(c, vec3(1.0, 0.35, 0.35), flash), 1.0);
      }`));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;

    loc = { pos: gl.getAttribLocation(prog, 'pos'), nor: gl.getAttribLocation(prog, 'nor') };
    for (const u of ['model', 'view', 'size', 'color', 'tint', 'grain', 'eye', 'straw', 'flash']) loc[u] = gl.getUniformLocation(prog, u);
    meshes = {};
    for (const [name, data] of Object.entries({ ball: sphere(), tube: cylinder(1), taper: cylinder(0.8), box: box(),
      potato: bumpy(0.075, 1.9), dirt: bumpy(0.13, 2.7), apple: appleShape(), carrot: carrotShape() })) {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      meshes[name] = { buffer, count: data.length / 6 };
    }
    return true;
  }

  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const C = {};
  for (const [k, v] of Object.entries({ skin: '#f0bd90', nose: '#e59a74', shirt: '#cf3535', jeans: '#3565bd', dark: '#274b91',
    boot: '#54331b', sole: '#2b190d', beard: '#b0602a', straw: '#f0c95c', band: '#a82c2c', gold: '#ffd84a',
    white: '#ffffff', black: '#141414', wood: '#8f6236', steel: '#b9c3cf', mouth: '#7a2020' })) C[k] = rgb(v);

  // tint und grain erzeugen eine natürliche Maserung statt glatter Farbe
  function part(mesh, base, at, size, color, turn, straw = 0, tint = null, grain = [0.45, 0.9]) {
    let m = mul(base, move(...at));
    if (turn) m = mul(m, turn);
    gl.uniformMatrix4fv(loc.model, false, mul(m, scale(...size)));
    gl.uniform3fv(loc.size, size);
    gl.uniform3fv(loc.color, color);
    gl.uniform1f(loc.straw, straw);
    gl.uniform3fv(loc.tint, tint || color.map(v => v * 0.62));
    gl.uniform2fv(loc.grain, grain);
    const { buffer, count } = meshes[mesh];
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.vertexAttribPointer(loc.pos, 3, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(loc.nor, 3, gl.FLOAT, false, 24, 12);
    gl.drawArrays(gl.TRIANGLES, 0, count);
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
    gl.enableVertexAttribArray(loc.pos);
    gl.enableVertexAttribArray(loc.nor);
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
    const c = document.createElement('canvas');
    c.width = c.height = PROP;
    c.getContext('2d').drawImage(canvas, 0, SIZE - PROP, PROP, PROP, 0, 0, PROP, PROP);
    return (set[i] = c);
  }

  function arm(body, side, swing, held) {
    const shoulder = chain(body, move(side * 20, 75, 0), rotX(swing), rotZ(side * 0.16));
    part('ball', shoulder, [0, 0, 0], [8, 8, 8], C.shirt);
    part('tube', shoulder, [0, -9, 0], [6.6, 9, 6.6], C.shirt);
    const elbow = chain(shoulder, move(0, -18, 0), rotX(-0.35));
    part('ball', elbow, [0, 0, 0], [6.8, 5, 6.8], C.shirt);
    part('taper', elbow, [0, -9, 0], [5, 9, 5], C.skin, rotX(Math.PI));
    part('ball', elbow, [0, -20, 0], [6.6, 7, 6.6], C.skin);
    if (held) drawProp(chain(elbow, move(0, -30, 2), scale(9, 9, 9)), held);
  }

  /* walk: Schrittphase (null = steht), throwing: 0..1 oder null, yaw: Blickrichtung (0 = zur Kamera) */
  function render({ yaw, walk, throwing, flash, held }) {
    const s = 2 / SPAN;
    if (!begin(SIZE, chain(scale(s, s, -1 / 300), rotX(PITCH), move(0, -MIDDLE, 0)))) return null;
    const step = walk === null ? 0 : Math.sin(walk);

    gl.uniform1f(loc.flash, flash);

    const root = chain(rotY(yaw), move(0, Math.abs(step) * 3, 0));

    // Beine
    for (const side of [-1, 1]) {
      const hip = chain(root, move(side * 9.5, 38, 0), rotX(side * step * 0.55));
      part('tube', hip, [0, -13, 0], [8.4, 14, 8.4], C.jeans);
      part('tube', hip, [0, -26, 0], [9, 2.4, 9], C.dark);
      part('ball', hip, [0, -32, 4], [8.5, 6.5, 13], C.boot);
      part('tube', hip, [0, -36, 4], [8, 1.4, 12.5], C.sole);
    }

    // Körper wippt leicht mit
    const body = chain(root, move(0, 0, 0), rotZ(step * 0.05), rotX(throwing === null ? 0.04 : -0.15 + throwing * 0.4));
    part('ball', body, [0, 47, 2], [20, 17, 17.5], C.jeans);
    part('ball', body, [0, 68, 0], [20.5, 18, 14.5], C.shirt);
    part('box', body, [0, 64, 13], [11, 9, 2.6], C.jeans, rotX(-0.12));
    part('box', body, [0, 61, 16], [5.5, 4, 0.8], C.dark, rotX(-0.12));
    for (const side of [-1, 1]) {
      part('box', body, [side * 9, 77, 9], [2.4, 9, 1.4], C.jeans, rotX(-0.65));
      part('box', body, [side * 8, 74, -9], [2.4, 15, 1.4], C.jeans, rotX(0.3));
      part('ball', body, [side * 9, 71.5, 15.5], [2.2, 2.2, 1.4], C.gold);
    }

    // Arme: rechts wirft er, links hält er die Mistgabel
    arm(body, -1, throwing === null ? step * 0.5 : -3.7 + throwing * 3, held);
    arm(body, 1, -0.55);
    const fork = chain(body, move(25, 38, 24), rotX(0.06));
    part('tube', fork, [0, 8, 0], [1.6, 44, 1.6], C.wood);
    part('box', fork, [0, 52, 0], [9, 1.3, 1.3], C.steel);
    for (const x of [-8, 0, 8]) part('taper', fork, [x, 63, 0], [1.2, 11, 1.2], C.steel);

    // Kopf
    const head = chain(body, move(0, 97, 1), rotX(0.02 + Math.abs(step) * 0.04));
    part('tube', head, [0, -15, -1], [7, 6, 7], C.skin);
    part('ball', head, [0, 0, 0], [16, 17.5, 15.5], C.skin);
    part('ball', head, [0, -10, 4.5], [14.5, 12.5, 13], C.beard);
    part('ball', head, [0, -8, 16], [4.5, 2, 2.4], C.mouth);
    part('ball', head, [0, -1, 17], [4.6, 4.3, 4.6], C.nose);
    for (const side of [-1, 1]) {
      part('ball', head, [side * 5, -5, 15.6], [6, 2.4, 3], C.beard, rotZ(side * -0.3));
      part('ball', head, [side * 6.2, 5, 12.8], [3.8, 4.2, 3], C.white);
      part('ball', head, [side * 5.8, 4.6, 15.2], [1.9, 2.2, 1.2], C.black);
      part('box', head, [side * 6.4, 10.2, 14.2], [4.6, 1.2, 1.4], C.beard, rotZ(side * 0.35));
      part('ball', head, [side * 16, 0, -1], [2.8, 4.6, 3.6], C.nose);
    }

    // Strohhut
    const hat = chain(head, move(0, 12, -1), rotX(-0.1));
    part('tube', hat, [0, 0, 0], [33, 1.3, 31], C.straw, null, 1);
    part('taper', hat, [0, 8, 0], [17.5, 8, 17], C.straw, null, 1);
    part('ball', hat, [0, 15.5, 0], [14, 4.5, 13.6], C.straw, null, 1);
    part('tube', hat, [0, 3.6, 0], [18, 2.6, 17.5], C.band);
    return canvas;
  }

  return { render, prop, SPAN, footY: SPAN / 2 + MIDDLE * Math.cos(PITCH) };
})();
