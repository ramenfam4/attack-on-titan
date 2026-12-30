'use strict';
/* Alle Töne entstehen hier live aus Schwingungen und Rauschen, nur das Knabbern des Supermauls ist eine Aufnahme (nibble.js).
   Weg jedes Tons: tone()/noise() -> Mischpult (Lautstärke) -> Begrenzer -> Lautsprecher, "wet" geht zusätzlich in den Hall. */

let audio = null, muted = false, mixer = null;
let level = 1;                // Lautstärke des Tons, der gerade gebaut wird (siehe SOUND_LEVEL)
const VOLUME = 0.6;           // Gesamtlautstärke

function initAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!audio && AC) useAudio(new AC());
  if (audio && audio.state === 'suspended') audio.resume();
}

function useAudio(ctx) {
  audio = ctx;
  const out = ctx.createGain(), limiter = ctx.createDynamicsCompressor(), hall = ctx.createConvolver(), plain = ctx.createGain();
  out.gain.value = muted ? 0 : VOLUME;
  limiter.threshold.value = -12;
  limiter.knee.value = 8;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.15;
  out.connect(limiter).connect(ctx.destination);
  plain.gain.value = muted ? 0 : 1;
  plain.connect(ctx.destination);

  const rate = ctx.sampleRate, echo = ctx.createBuffer(2, Math.floor(rate * 1.3), rate), hiss = ctx.createBuffer(1, rate * 2, rate);
  for (let c = 0; c < 2; c++) {
    const data = echo.getChannelData(c);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
  }
  const data = hiss.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  hall.buffer = echo;
  hall.connect(out);
  mixer = { out, hall, hiss, plain };
  loadNibbles(ctx);
}

function toggleMute() {
  muted = !muted;
  if (!mixer) return;                                                  // auch laufende Töne verstummen
  mixer.out.gain.setTargetAtTime(muted ? 0 : VOLUME, audio.currentTime, 0.015);
  mixer.plain.gain.setTargetAtTime(muted ? 0 : 1, audio.currentTime, 0.015);
}

/* Lautstärke: in "attack" Sekunden auf vol, dann bis zum Ende (len) ausklingen. hold = Anteil, der voll stehen bleibt */
function shape(source, o, t, len) {
  const vol = o.vol * level, gain = audio.createGain(), attack = Math.min(o.attack || 0.004, len * 0.6);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + attack);
  if (o.hold) gain.gain.setValueAtTime(vol, t + Math.max(attack, len * o.hold));
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
  source.connect(gain).connect(mixer.out);
  if (o.wet) {
    const send = audio.createGain();
    send.gain.value = o.wet;
    gain.connect(send).connect(mixer.hall);
  }
}

function filtered(source, type, from, to, q, t, len) {
  const filter = audio.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + len);
  return source.connect(filter);
}

/* Ton: f -> to (Hz), len (s), vol, type, at = Verzögerung, lp/lpTo = Tiefpass, wobble = [Hz, Stärke in Hz] */
function tone(o) {
  const t = audio.currentTime + (o.at || 0), osc = audio.createOscillator();
  osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(o.f, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || o.len));
  if (o.detune) osc.detune.value = o.detune;
  if (o.wobble) {
    const lfo = audio.createOscillator(), depth = audio.createGain();
    lfo.frequency.value = o.wobble[0];
    depth.gain.value = o.wobble[1];
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + o.len);
  }
  shape(o.lp ? filtered(osc, 'lowpass', o.lp, o.lpTo || o.lp, 1, t, o.len) : osc, o, t, o.len);
  osc.start(t);
  osc.stop(t + o.len + 0.02);
}

/* Rauschen: der Filter wandert von f nach to */
function noise(o) {
  const t = audio.currentTime + (o.at || 0), src = audio.createBufferSource();
  src.buffer = mixer.hiss;
  src.loop = true;
  shape(filtered(src, o.type || 'lowpass', o.f, o.to || o.f, o.q || 0.8, t, o.len), o, t, o.len);
  src.start(t, Math.random() * 1.9);
  src.stop(t + o.len + 0.02);
}

/* Metall und Glocken: mehrere schiefe Obertöne, die hohen verklingen schneller */
function bell(f, len, vol, at = 0, wet = 0.3, parts = [1, 2.01, 2.98, 4.2]) {
  parts.forEach((p, i) => tone({ f: f * p, len: len / (1 + i * 0.55), vol: vol / (1 + i * 0.9), at, wet }));
}
const punch = (f, len, vol, at = 0) => tone({ f, to: f * 0.3, glide: len * 0.6, len, vol, at });
const semis = n => 2 ** (n / 12);
const vary = (amount = 0.04) => 1 + (Math.random() * 2 - 1) * amount;

/* Die ursprünglichen, schlichten Töne, ohne Hall und Begrenzer. Der pinke Wurm behält sie auf Wunsch */
function beep(from, to, len, vol, type, delay = 0) {
  const t = audio.currentTime + delay, osc = audio.createOscillator(), gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + len);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
  osc.connect(gain).connect(mixer.plain);
  osc.start(t);
  osc.stop(t + len);
}
function hiss(from, to, len, vol, type = 'lowpass') {
  const t = audio.currentTime, src = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
  src.buffer = mixer.hiss;
  filter.type = type;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + len);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.05, len / 4));
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(filter).connect(gain).connect(mixer.plain);
  src.start(t, Math.random());
  src.stop(t + len);
}

/* ---------- Knabbern: das Supermaul frisst wie ein Hamster ---------- */
const NIBBLE_VOLUME = 0.5;
let nibbles = null, nibbleLast = null, nibbleAt = 0;

function loadNibbles(ctx) {
  const bytes = Uint8Array.from(atob(NIBBLE_WAV), c => c.charCodeAt(0));
  ctx.decodeAudioData(bytes.buffer, buffer => { nibbles = buffer; }, () => {});
}

// Ein einzelner Knabberer. near = 0 (aus) bis 1 (ganz nah). Der vorige wird ausgeblendet, damit nichts doppelt klingt
function nibble(near) {
  if (!audio || !nibbles || muted) return;
  const now = audio.currentTime, len = nibbles.duration / NIBBLE_COUNT, src = audio.createBufferSource(), gain = audio.createGain();
  if (nibbleLast) nibbleLast.gain.setTargetAtTime(0, now, 0.006);
  src.buffer = nibbles;
  gain.gain.value = near * NIBBLE_VOLUME;
  src.connect(gain).connect(mixer.plain);
  src.start(now, nibbleAt * len, len);
  nibbleAt = (nibbleAt + 1) % NIBBLE_COUNT;
  nibbleLast = gain;
}

/* ---------- Serien: schnelles Fressen und schnelle Kills klingen immer höher ---------- */
const EAT_NOTES = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
let eatStep = 0, eatLast = -9, killStep = 0, killLast = -99;

const SOUNDS = {
  eat(value = 1) {
    const now = audio.currentTime;
    eatStep = now - eatLast > 0.7 ? 0 : eatStep + 1;
    eatLast = now;
    const last = EAT_NOTES.length - 1, i = eatStep % (last * 2);       // Tonleiter hoch und wieder runter
    const big = Math.min(1, value / 6), f = 440 * semis(EAT_NOTES[i > last ? last * 2 - i : i]) * (1 - big * 0.35);
    tone({ f: f * 0.7, to: f * 1.25, glide: 0.045, len: 0.09 + big * 0.06, vol: 0.09 + big * 0.07 });
    tone({ f: f * 2.5, len: 0.05, vol: 0.02, type: 'triangle', at: 0.02 });
    noise({ f: 2600 * vary(0.2), to: 900, len: 0.035, vol: 0.07 + big * 0.08, type: 'bandpass', q: 1.5 });
  },
  kill() {
    const now = audio.currentTime;
    killStep = now - killLast > 6 ? 0 : Math.min(8, killStep + 1);
    killLast = now;
    const up = semis([0, 2, 4, 5, 7, 9, 11, 12, 14][killStep]);
    punch(170, 0.32, 0.5);
    noise({ f: 3800, to: 260, len: 0.17, vol: 0.4 });
    noise({ f: 1500, to: 500, len: 0.1, vol: 0.25, type: 'bandpass', q: 2.5, at: 0.05 });
    bell(587 * up, 0.55, 0.13, 0.07);
    bell(880 * up, 0.8, 0.14, 0.16);
  },

  /* ----- Map zieht sich zusammen ----- */
  zoneTick(left = 5) {
    const f = left <= 1 ? 990 : 660;
    tone({ f, len: left <= 1 ? 0.32 : 0.12, vol: 0.14, type: 'triangle', wet: 0.25 });
    punch(110, 0.14, 0.22);
  },
  zone() {
    for (let i = 0; i < 2; i++) {                                      // zwei Hornstöße
      const at = i * 1.05;
      [73.4, 110, 146.8].forEach((f, k) => [-9, 9].forEach(detune =>
        tone({ f: f * 0.94, to: f, glide: 0.18, len: 0.95, vol: 0.085 - k * 0.015, type: 'sawtooth', at, detune, attack: 0.07, hold: 0.6, lp: 380, lpTo: 1100, wet: 0.35 })));
    }
    noise({ f: 70, to: 190, len: 2.8, vol: 0.5, attack: 0.5, hold: 0.5 });
    tone({ f: 34, to: 52, len: 2.6, vol: 0.28, attack: 0.3, hold: 0.6 });
  },
  zonePulse() {
    punch(95, 0.26, 0.3);
    punch(80, 0.3, 0.22, 0.2);
    noise({ f: 120, to: 420, len: 0.7, vol: 0.12, attack: 0.25, type: 'bandpass' });
  },
  zoneEnd() {
    punch(120, 0.7, 0.55);
    noise({ f: 900, to: 60, len: 0.9, vol: 0.45, wet: 0.2 });
    bell(196, 1.4, 0.16, 0.02, 0.4);
  },

  /* ----- GOATED, Bauer, Runde ----- */
  goat() {
    [[392, 0], [523, 0.1], [659, 0.2], [784, 0.3]].forEach(([f, at], i) => [-7, 7].forEach(detune =>
      tone({ f, len: i === 3 ? 0.85 : 0.2, vol: 0.075, type: 'sawtooth', at, detune, attack: 0.012, hold: 0.4, lp: 900, lpTo: 3200, wet: 0.35 })));
    [523, 659].forEach(f => tone({ f, len: 0.8, vol: 0.06, type: 'sawtooth', at: 0.3, attack: 0.02, hold: 0.4, lp: 1000, lpTo: 2600, wet: 0.35 }));
    punch(130, 0.4, 0.35, 0.3);
    bell(1568, 0.9, 0.05, 0.34);
  },
  goatEnd() {
    [659, 523, 392].forEach((f, i) => tone({ f, to: f * 0.97, len: 0.24, vol: 0.11, type: 'triangle', at: i * 0.11, wet: 0.3 }));
    noise({ f: 2200, to: 300, len: 0.5, vol: 0.08, type: 'bandpass' });
  },
  danger() {
    [0, 0.16].forEach(at => [185, 196].forEach(f => tone({ f, to: f * 1.12, len: 0.15, vol: 0.09, type: 'sawtooth', at, lp: 1400 })));
  },
  farmer() {
    [[98, 0], [98, 0.28], [92.5, 0.56], [73.4, 0.84]].forEach(([f, at], i) => {
      [1, 2, 3].forEach(p => tone({ f: f * p, len: i === 3 ? 0.9 : 0.26, vol: 0.13 / p, type: 'sawtooth', at, attack: 0.02, hold: 0.5, lp: 700, lpTo: 450, wet: 0.3 }));
      punch(90, 0.25, 0.4, at);                                        // schwere Schritte
    });
  },
  win() {
    [[523, 0], [659, 0.13], [784, 0.26], [1047, 0.39]].forEach(([f, at], i) => {
      tone({ f, len: i === 3 ? 1.1 : 0.22, vol: 0.12, type: 'triangle', at, hold: 0.3, wet: 0.35 });
      tone({ f: f / 2, len: i === 3 ? 1.1 : 0.22, vol: 0.06, type: 'sawtooth', at, hold: 0.3, lp: 1500, wet: 0.2 });
    });
    [659, 784].forEach(f => tone({ f, len: 1.1, vol: 0.07, type: 'triangle', at: 0.39, hold: 0.3, wet: 0.35 }));
    [2093, 2637, 3136].forEach((f, i) => bell(f, 0.6, 0.035, 0.5 + i * 0.09, 0.5, [1, 2.4]));
    punch(130, 0.4, 0.35, 0.39);
  },
  die() {
    punch(150, 0.5, 0.5);
    noise({ f: 2600, to: 120, len: 0.45, vol: 0.4 });
    [330, 311, 262, 165].forEach((f, i) => tone({ f, to: f * (i === 3 ? 0.6 : 0.96), len: i === 3 ? 0.8 : 0.2, vol: 0.13, type: 'triangle', at: 0.12 + i * 0.16, wet: 0.35 }));
  },

  // Sturz in die Schlucht: Pfeifen, das immer tiefer und leiser wird, dann ein dumpfer Aufschlag weit unten
  fall() {
    tone({ f: 1150, to: 170, len: 1.35, vol: 0.13, wobble: [7, 18], wet: 0.45 });
    noise({ f: 1400, to: 250, len: 1.2, vol: 0.12, type: 'bandpass', attack: 0.2, wet: 0.3 });
    punch(75, 0.4, 0.28, 1.45);
    noise({ f: 320, to: 60, len: 0.6, vol: 0.2, at: 1.45, wet: 0.6 });
  },

  /* ----- Treffer ----- */
  splat() {
    noise({ f: 2400 * vary(0.2), to: 260, len: 0.13, vol: 0.38 });
    noise({ f: 700, to: 240, len: 0.2, vol: 0.28, type: 'bandpass', q: 3, at: 0.03 });
    punch(150 * vary(0.1), 0.14, 0.3);
  },
  boom() {
    noise({ f: 5000, to: 400, len: 0.09, vol: 0.4 });
    noise({ f: 1500 * vary(0.15), to: 55, len: 0.85, vol: 0.5, wet: 0.2 });
    punch(125 * vary(), 0.55, 0.5);
  },
  thud() {
    punch(100 * vary(), 0.4, 0.55);
    noise({ f: 650, to: 60, len: 0.4, vol: 0.45 });
    noise({ f: 2200, to: 700, len: 0.3, vol: 0.06, type: 'bandpass', at: 0.1 });     // rieselnde Erde
  },
  clang() {
    bell(740 * vary(0.05), 0.6, 0.15, 0, 0.3, [1, 1.52, 2.76, 4.1, 5.4]);
    noise({ f: 5200, len: 0.03, vol: 0.2, type: 'highpass' });
  },
  cut() {
    noise({ f: 1200, to: 7000, len: 0.13, vol: 0.32, type: 'bandpass', q: 1.8, attack: 0.05 });
    noise({ f: 1500, to: 250, len: 0.13, vol: 0.35, at: 0.1 });
    tone({ f: 520, to: 130, len: 0.2, vol: 0.12, type: 'triangle', at: 0.1 });
  },

  /* ----- Fähigkeiten ----- */
  fire() {
    noise({ f: 250, to: 2200, len: 0.3, vol: 0.45, attack: 0.09 });
    noise({ f: 1900, to: 180, len: 0.8, vol: 0.32, at: 0.2 });
    tone({ f: 75, to: 150, len: 0.4, vol: 0.2, type: 'triangle', attack: 0.06 });
    for (let i = 0; i < 6; i++) noise({ f: 3200 * vary(0.4), len: 0.02, vol: 0.16, type: 'bandpass', q: 3, at: 0.3 + i * 0.09 * vary(0.4) });     // Knistern
  },
  zap() {
    for (let i = 0; i < 5; i++) noise({ f: 6500 * vary(0.3), to: 2600, len: 0.035, vol: 0.34, type: 'highpass', at: i * 0.035 * vary(0.3) });
    tone({ f: 1900, to: 90, len: 0.2, vol: 0.12, type: 'sawtooth', wobble: [95, 420] });
    noise({ f: 1100, to: 55, len: 1.4, vol: 0.42, at: 0.1, wet: 0.25 });
    punch(110, 0.5, 0.35, 0.09);
  },
  wind() {
    noise({ f: 300, to: 1900, len: 0.5, vol: 0.55, type: 'bandpass', q: 1.6, attack: 0.18 });
    noise({ f: 1900, to: 260, len: 0.95, vol: 0.45, type: 'bandpass', q: 1.6, at: 0.32, attack: 0.08 });
    noise({ f: 180, to: 90, len: 0.9, vol: 0.3, at: 0.1, attack: 0.12 });
  },
  earth() {
    noise({ f: 210, to: 60, len: 1.3, vol: 0.75, attack: 0.05 });
    [0, 0.13, 0.31].forEach(at => punch(105 * vary(0.15), 0.32, 0.36, at));
    noise({ f: 1300, to: 350, len: 0.22, vol: 0.25, type: 'bandpass', q: 1.5, at: 0.02 });
  },
  iron() {
    punch(160, 0.18, 0.3);
    bell(294, 0.9, 0.17, 0, 0.35, [1, 1.51, 2.74, 4.07, 5.6]);
    bell(440, 0.8, 0.11, 0.13, 0.35, [1, 1.51, 2.74, 4.07]);
  },
  ghost() {
    [880, 1109, 1319].forEach((f, i) => tone({ f, to: f * 0.42, len: 0.75, vol: 0.06, at: i * 0.05, attack: 0.08, wobble: [6, 14], wet: 0.7 }));
    noise({ f: 4200, to: 600, len: 0.7, vol: 0.1, type: 'bandpass', attack: 0.15, wet: 0.4 });
  },
  dig() {
    for (let i = 0; i < 4; i++) noise({ f: 1100 * vary(0.25) / (1 + i * 0.35), to: 200, len: 0.16, vol: 0.4, at: i * 0.12 });       // Schaufeln, immer dumpfer
    noise({ f: 420, to: 70, len: 1.2, vol: 0.45, at: 0.15 });
    tone({ f: 130, to: 42, len: 0.8, vol: 0.22 });
  },
  erupt() {
    noise({ f: 4200, to: 300, len: 0.14, vol: 0.45 });
    noise({ f: 1700, to: 50, len: 1.2, vol: 0.6, wet: 0.2 });
    punch(140, 0.8, 0.6);
    noise({ f: 1800, to: 600, len: 0.6, vol: 0.09, type: 'bandpass', at: 0.35 });
  },
  warp() {
    tone({ f: 180, to: 1900, len: 0.2, vol: 0.14, attack: 0.05, wet: 0.35 });
    noise({ f: 500, to: 6500, len: 0.22, vol: 0.2, type: 'bandpass', q: 1.5, attack: 0.1 });
    tone({ f: 1700, to: 240, len: 0.45, vol: 0.1, type: 'triangle', at: 0.2, wobble: [16, 60], wet: 0.6 });
    punch(120, 0.22, 0.3, 0.2);
  },
  heal() {
    [523, 659, 784, 988, 1319].forEach((f, i) => tone({ f, len: 0.75, vol: 0.075, at: i * 0.085, attack: 0.012, wet: 0.6 }));
    [262, 392].forEach(f => tone({ f, len: 1.2, vol: 0.07, type: 'triangle', attack: 0.2, hold: 0.3, wet: 0.4 }));
  },
  swap() {
    tone({ f: 700, len: 0.05, vol: 0.12, type: 'triangle' });
    tone({ f: 1050, len: 0.09, vol: 0.12, type: 'triangle', at: 0.05, wet: 0.2 });
  },

  /* ----- Supermaul (pink): die alten Töne für Brüllen, Zubeißen, Vorwarnung und Ende ----- */
  maul() {
    beep(95, 48, 0.9, 0.14, 'sawtooth');
    beep(101, 44, 0.9, 0.1, 'sawtooth');
    hiss(260, 900, 0.8, 0.3, 'bandpass');
    beep(620, 180, 0.5, 0.03, 'sawtooth', 0.1);
  },
  bite() {
    hiss(3200, 500, 0.09, 0.28);
    beep(170, 70, 0.08, 0.1, 'triangle');
  },
  warn() { beep(1150, 1050, 0.09, 0.1, 'square'); },
  maulEnd() { beep(420, 130, 0.25, 0.1, 'triangle'); },
};

/* Gleiche Töne dürfen nicht übereinander liegen, sonst wird es bei 50 Würmern nur laut (Mindestabstand in Sekunden) */
const SOUND_GAP = { eat: 0.045, kill: 0.05, splat: 0.07, boom: 0.09, thud: 0.09, bite: 0.08, clang: 0.12, cut: 0.08, danger: 0.4 };
/* Feinabgleich, damit kein Ton heraussticht oder untergeht (ohne Eintrag: 1) */
const SOUND_LEVEL = {
  zoneTick: 1.3, cut: 1.3, splat: 1.2, zonePulse: 1.1,
  eat: 0.85, farmer: 0.9, zoneEnd: 0.8, zap: 0.85, clang: 0.8, erupt: 0.75, ghost: 0.75, goat: 0.7, iron: 0.65, heal: 0.6, win: 0.6,
};
const lastPlayed = {};
const sfx = {};
for (const name in SOUNDS) {
  sfx[name] = arg => {
    if (!audio || muted) return;
    const now = audio.currentTime;
    if (now - lastPlayed[name] < (SOUND_GAP[name] || 0.06)) return;
    lastPlayed[name] = now;
    level = SOUND_LEVEL[name] || 1;
    SOUNDS[name](arg);
  };
}
