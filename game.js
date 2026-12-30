'use strict';

/* ================== Events (in der Lobby wählbar) ================== */
// Neues Event: einfach einen weiteren Eintrag ergänzen, die Lobby zeigt ihn automatisch an
const EVENTS = {
  classic: {
    name: 'Klassisch', icon: '🐐', text: 'Besiege den Bauern für neue Fähigkeiten. Nach einem Sieg behältst du sie und deine Größe.',
    worms: 18, worldRadius: 2600, food: 900, farmer: true, goat: true, map: 'Normale Map',
    keepOnWin: true,      // nach einem Sieg bleiben Fähigkeit und Größe erhalten
    enemyGrowth: 0.2,     // Gegner werden pro Runde um 20 % größer und etwas klüger
  },
  showdown: {
    name: 'Showdown', icon: '⚔️', text: 'Kein Bauer, dafür mehr Gegner und mehr Platz. Der Letzte gewinnt!',
    worms: 30, worldRadius: 3700, food: 1800, farmer: false, goat: true, map: 'Große Map',
    enemyGrowth: 0.08,
  },
  infinity: {
    name: 'Infinity', icon: '♾️', text: 'Du gegen 49 Gegner. Jeder Sieg macht dich 20 % größer und bringt dir eine neue Fähigkeit!',
    worms: 50, worldRadius: 4800, food: 3000, farmer: false, goat: false, map: 'Riesige Map',
    keepOnWin: true,
    shrink: { after: 60, time: 75, to: 900 },      // nach 60 s zieht sich die Map 75 s lang zusammen, bis auf Radius 900
    winGrowth: 0.2,       // nach einem Sieg startet man die nächste Runde um 20 % größer
    winAbility: true,     // und bekommt eine zufällige Fähigkeit dazu
    keepLook: true,       // der Wurm sieht immer aus wie am Anfang, egal welche Fähigkeit gewählt ist
    enemyGrowth: 0.2,
  },
  sumo: {
    name: 'Sumo', icon: '🥋', text: 'Alle sind blau. Puste die anderen mit deinem Windstoß in die Schlucht! Jeder Sieg macht dich 20 größer.',
    worms: 16, worldRadius: 1300, food: 0, farmer: false, goat: false, map: 'Mittlere Map',
    sumo: true,           // Pokéball-Arena über einer Schlucht: Nur wer hinausgeweht wird, fällt hinunter
    element: 'wind',      // alle haben diese Fähigkeit
    cooldown: 2,          // Sekunden Nachladezeit, für dich und die Gegner
    size: 20,             // so groß beginnen alle, Boosten kostet nichts
    winSize: 20,          // pro Sieg startet man selbst um so viel größer, die Gegner nicht
    enemyGrowth: 0.1,     // Gegner werden hier nur klüger, nicht größer
  },
};

/* ================== Einstellungen (hier kannst du alles anpassen) ================== */
const CFG = {
  // worms, worldRadius und food kommen aus dem gewählten Event (siehe oben)
  startMass: 20,
  speed: 190,
  boostSpeed: 340,
  goatEvery: 30,        // alle X Sekunden startet der GOATED-Modus
  goatDuration: 8,      // so lange dauert er
  goatSpeedFactor: 1.25,
  graceTime: 1,         // kurzer Schutz direkt danach
  spawnShield: 2,
  growth: 0.4,          // Wachstum pro Futter (1 = schnell, 0.4 = langsam)

  // Gegner
  enemyMaxRounds: 10,     // nach so vielen Siegen werden sie nicht mehr stärker
  botGoatEvery: [45, 90], // jeder Gegner wird alle 45 bis 90 Sekunden GOATED
  botGoatMax: 3,          // höchstens so viele goatete Gegner gleichzeitig
  huntPause: [3, 7],      // Sekunden Pause zwischen zwei Jagden
  huntLead: 150,          // so weit vor dem Opfer kreuzen sie
  maxHunters: 3,          // höchstens so viele Jäger auf dasselbe Opfer

  // Bauer: Zuwachs pro Runde (0.25 = +25 %)
  farmerMoreLives: 0.25,
  farmerMoreThrows: 0.12,
  farmerMoreSpeed: 0.08,
  farmerMoreArea: 0.04,
  farmerMaxRounds: 10,    // danach wird er nicht mehr stärker
  farmerFirst: 60,      // nach so vielen Sekunden kommt er zum ersten Mal
  farmerEvery: 120,     // so lange ist er danach jeweils weg
  farmerStay: 40,       // so lange jagt er
  farmerSpeed: 70,
  farmerScale: 2.6,     // Größe
  farmerLives: 14,
  farmerGoat: 10,       // GOATED-Sekunden für den, der ihn besiegt
  farmerFood: 130,      // so viele Futterstücke hinterlässt er
  farmerRange: 950,     // Wurfweite
  throwEvery: 1,        // Sekunden zwischen zwei Würfen
  warnTime: 0.9,        // so lange vor dem Aufprall erscheint die Fläche
  zoneLinger: 0.4,      // so lange bleibt sie nach dem Aufprall tödlich

  // Fähigkeiten
  powerGrowth: 0.09,    // so stark steigt der Schaden mit der Größe
  powerMax: 3,          // höchstens dreifacher Schaden
  powerReach: 0.4,      // Anteil davon, der auch Fläche, Wucht und Dauer vergrößert
  botCooldown: 1.5,     // Gegner warten so viel länger als du
  fireSpeed: 640,
  fireRange: 1000,
  zapSpeed: 640,
  zapTime: 2.5,
  ironTime: 4,          // so lange hält der Eisenschild
  ironSpeed: 0.5,       // so langsam ist man dabei (0.5 = halbes Tempo)
  ghostTime: 4,         // so lange ist man unsichtbar
  ghostShimmer: 230,    // erst so nah siehst du einen unsichtbaren Gegner schwach schimmern
  digTime: 5,           // so lange ist der schwarze Wurm unter der Erde
  digSpeed: 1.25,       // Tempo beim Graben
  digMin: 0.5,          // so lange muss er mindestens unten bleiben, damit ein Doppelklick ihn nicht sofort zurückholt
  digExit: 0.5,         // so schnell kommt er nach einem erneuten Klick heraus
  digWarn: 1.2,         // so lange vorher bebt der Boden, bevor er herausbricht
  digRadius: 230,       // Umkreis des Ausbruchs
  warpRange: 420,       // so weit springt der lila Wurm, große Würmer weiter
  warpTime: 0.45,       // so lange verschwindet sein Körper im Eingang (nur Optik)
  warpShield: 0.8,      // kurzer Schutz beim Landen, für ihn und für alle, auf denen er landet
  healTime: 5,          // so lange wächst der grüne Wurm
  healGrowth: 12,       // Größe pro Sekunde, große Würmer mehr
  healRegrow: 24,       // so viele abgetrennte Körperstücke wachsen pro Sekunde nach
  maulTime: 4,          // so lange ist das Supermaul offen
  maulWarn: 1.2,        // so viele Sekunden vor dem Ende beginnt die Vorwarnung
  mouthSize: 2.7,       // Größe des Mauls im Vergleich zum Wurm
  maulSpeed: 1.3,       // so viel schneller ist man dabei
  biteEvery: 0.18,      // Sekunden zwischen zwei Bissen
  biteSize: 3,          // Körperstücke pro Biss, bei großen Würmern mehr
  windRadius: 420,
  windForce: 2100,      // Wucht des Windstoßes, schiebt etwa ein Drittel davon weit
  earthRange: 650,
  earthTargets: 4,
};

// Die Farbe bestimmt die Fähigkeit. damage = Schaden am Bauern (bei Erde pro Brocken)
const ELEMENTS = {
  fire: { name: 'Feuerball', icon: '🔥', color: '#ff4545', cooldown: 4, damage: 2 },
  zap: { name: 'Blitztempo', icon: '⚡', color: '#fff04a', cooldown: 7, damage: 3 },
  wind: { name: 'Windstoß', icon: '💨', color: '#3f8cff', cooldown: 6, damage: 1 },
  earth: { name: 'Erdregen', icon: '🪨', color: '#a06a3c', cooldown: 8, damage: 1 },
  iron: { name: 'Eisenschild', icon: '🛡️', color: '#98a2ae', cooldown: 10, damage: 3 },
  ghost: { name: 'Unsichtbar', icon: '👻', color: '#f2f5fb', cooldown: 10, damage: 3 },
  maul: { name: 'Supermaul', icon: '👄', color: '#ff69b8', cooldown: 9, damage: 3 },
  // ui = helle Farbe für Anzeige und Minikarte, weil Schwarz dort nicht zu sehen wäre
  dig: { name: 'Erdtunnel', icon: '🕳️', color: '#1a1c22', ui: '#a4aec0', cooldown: 13, damage: 4 },
  warp: { name: 'Teleport', icon: '🌀', color: '#8f3dff', ui: '#b57bff', cooldown: 7, damage: 0 },
  heal: { name: 'Heilung', icon: '🌿', color: '#2fb84c', cooldown: 12, damage: 0 },
};

const VEGGIES = {
  potato: { radius: 135, flight: 1.7, color: '#b98a4e' },
  apple: { radius: 105, flight: 1.4, color: '#e8323c' },
  carrot: { radius: 80, flight: 1.1, color: '#ff8a1f' },
  dirt: { radius: 75, flight: 1.1, color: '#8a5a32' },     // Erdregen, wirft nicht der Bauer
};
const FARMER_KINDS = ['potato', 'apple', 'carrot'];

const FOOD_COLORS = ['#ff5d6c', '#4fa3ff', '#4be08a', '#c77dff', '#ff9f43', '#2fd6d6', '#ff7ac8'];
const BOT_NAMES = ['Schlangi', 'Noodle', 'Zischer', 'Kobra Kai', 'Wurmi', 'Python', 'Slinky', 'Viper',
  'Nagini', 'Spaghetti', 'Mamba', 'Anakonda', 'Kringel', 'Turbo', 'Natter', 'Sssam', 'Blitz', 'Boa',
  'Gummiwurm', 'Rassel', 'Danger Noodle', 'Zorro', 'Kaa', 'Lasso', 'Schnürsenkel', 'Otto',
  'Zappel', 'Ringelchen', 'Schleicher', 'Makkaroni', 'Taipan', 'Kreuzotter', 'Zischa', 'Wirbel', 'Tagliatelle', 'Drako', 'Knäuel', 'Sidewinder',
  'Lindwurm', 'Pünktchen', 'Schnellzunge', 'Rasputin', 'Kobold', 'Glibber', 'Medusa', 'Schlingel', 'Basilisk', 'Fluffy', 'Hydra', 'Bandnudel', 'Kroko', 'Züngler'];

/* ================== Hilfen ================== */
const $ = id => document.getElementById(id);
const TAU = Math.PI * 2;
const TOUCH = matchMedia('(pointer: coarse)').matches;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

function randomPoint(maxR) {
  const a = rand(0, TAU), r = Math.sqrt(Math.random()) * maxR;
  return { x: Math.cos(a) * r, y: Math.sin(a) * r };
}

// localStorage kann gesperrt sein, dann läuft das Spiel einfach ohne Speichern
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* egal */ } },
};

/* ================== Spielzustand ================== */
let state = 'menu';           // menu | play | pause | won | dead
let snakes = [], foods = [], particles = [];
let fireballs = [], waves = [];
let round = 1, wonTimer = 0, unfocused = false;
let player = null;
let time = 0, cycle = 0, deadTimer = 0;
let farmer = null, farmerTimer = 0, veggies = [];
let deathText = '', place = 1;
const input = { x: 1, y: 0, keys: new Set(), mouseBoost: false, btnBoost: false };
let falls = [];                // Würmer, die gerade in die Schlucht stürzen (Sumo)
const camera = { x: 0, y: 0, zoom: 1, shake: 0, glideX: 0, glideY: 0 };

const isRunning = () => state === 'play' || state === 'won' || state === 'dead';
const isGoated = s => s.goat > 0;
// Treffen zwei GOATED-Schlangen aufeinander, gewinnt die, die mehr gegessen hat
const beats = (a, b) => isGoated(a) && (!isGoated(b) || a.eaten > b.eaten);
const isBuried = s => s.dig > 0;
const untouchable = s => s.shield > 0 || isBuried(s);
const isHidden = s => s.ghost > 0 || isBuried(s);   // Gegner und Bauer sehen ihn dann nicht
const isSafe = s => isGoated(s) || untouchable(s);

// Diese Fähigkeiten wirken eine Zeit lang (gleichnamiger Zähler am Wurm), davon läuft immer nur eine
const TIMED = ['zap', 'iron', 'ghost', 'maul', 'dig', 'heal'];
const activeElement = s => TIMED.find(e => s[e] > 0);
const canUse = s => s.alive && s.cool <= 0 && !isBuried(s) && !(TIMED.includes(s.element) && activeElement(s));

/* ================== Schlangen ================== */
class Snake {
  constructor(name, element, pos, mass, angle = rand(0, TAU)) {
    this.name = name;
    this.element = element;      // gewählte Fähigkeit
    this.skin = element;         // Aussehen am Anfang
    this.abilities = [element];  // alle Fähigkeiten, die er besitzt
    this.cools = {};             // Abklingzeit je Fähigkeit
    this.coolMaxes = {};
    this.zap = 0;                // restliche Sekunden Blitztempo
    this.iron = 0;               // restliche Sekunden Eisenschild
    this.lastClang = 0;
    this.maul = 0;               // restliche Sekunden Supermaul
    this.biteWait = 0;
    this.lastBite = -9;
    this.maulTouch = -9;         // wann das Supermaul zuletzt einen Wurm berührt hat
    this.dig = 0;                // restliche Sekunden unter der Erde
    this.digGoal = null;         // dorthin gräbt ein Gegner
    this.tunnel = [];
    this.emerged = -99;          // wann er zuletzt aus der Erde kam (Krümel auf der Haut)
    this.bolts = null;
    this.boltTime = 0;
    this.ghost = 0;              // restliche Sekunden unsichtbar
    this.heal = 0;               // restliche Sekunden Heilung
    this.healMax = 1;
    this.ramHit = false;
    this.pushX = this.pushY = 0; // Windstoß
    this.pusher = null;
    this.pushTimer = 0;
    this.airborne = false;       // Sumo: fliegt gerade über andere hinweg
    this.limit = Infinity;       // Längengrenze nach einem Treffer am Körper
    this.mass = mass;
    this.eaten = mass;           // alles bisher Gegessene, Boosten verringert es nicht
    this.goatMax = 1;
    this.goat = 0;               // restliche Sekunden im GOATED-Modus
    this.goatWait = rand(20, CFG.botGoatEvery[1]);
    this.prey = null;
    this.huntTimer = rand(3, 10);
    this.courage = rand(0.5, 1);
    this.care = rand(0.55, 1);     // wie weit ein Gegner vorausschaut
    this.reflex = rand(0.1, 0.7);  // wie früh ein Gegner auf Einschlagflächen reagiert
    this.angle = this.target = angle;
    this.alive = true;
    this.boosting = false;
    this.shield = CFG.spawnShield;
    this.kills = 0;
    this.dropTimer = 0;
    this.think = rand(0, 0.2);
    this.segs = [];
    for (let i = 0; i < this.segCount; i++) {
      this.segs.push({
        x: pos.x - Math.cos(this.angle) * i * this.spacing,
        y: pos.y - Math.sin(this.angle) * i * this.spacing,
      });
    }
  }
  // Das Aussehen folgt der gewählten Fähigkeit, außer im Event bleibt es fest
  get look() { return EVENTS[mode].keepLook ? this.skin : this.element; }
  get color() { return ELEMENTS[this.look].color; }
  get cool() { return this.cools[this.element] || 0; }
  set cool(v) { this.cools[this.element] = v; }
  get coolMax() { return this.coolMaxes[this.element] || 1; }
  set coolMax(v) { this.coolMaxes[this.element] = v; }
  get head() { return this.segs[0]; }
  get radius() { return Math.min(44, 9 + Math.sqrt(this.mass) * 0.75); }
  get spacing() { return this.radius * 0.55; }
  get segCount() { return Math.max(3, Math.floor(Math.min(200, this.limit, 12 + Math.sqrt(this.mass) * 3.2))); }

  grow(value) {
    const gain = value * CFG.growth;
    this.mass += gain;
    this.eaten += gain;
    this.limit += gain * 1.5;    // abgetrennter Körper wächst nur durch Fressen nach
  }

  // Heilung: wächst ohne Futter, und ein abgetrennter Körper kommt schnell zurück. Zählt nicht als gegessen.
  regrow(dt) {
    const gain = CFG.healGrowth * powerOf(this) * dt;
    this.mass += gain;
    this.limit += CFG.healRegrow * dt + gain * 1.5;
  }

  move(dt) {
    const goated = isGoated(this), r = this.radius;
    this.shield = Math.max(0, this.shield - dt);
    for (const e in this.cools) this.cools[e] = Math.max(0, this.cools[e] - dt);
    this.zap = Math.max(0, this.zap - dt);
    this.iron = Math.max(0, this.iron - dt);
    this.ghost = Math.max(0, this.ghost - dt);
    if (this.heal > 0) this.regrow(Math.min(dt, this.heal));
    this.heal = Math.max(0, this.heal - dt);
    const maulBefore = this.maul;
    this.maul = Math.max(0, this.maul - dt);
    if (this === player && maulBefore > 0) {
      // Vorwarnung: vier Pieptöne, dann der Schlusston
      const beat = CFG.maulWarn / 4;
      if (this.maul === 0) sfx.maulEnd();
      else if (this.maul < CFG.maulWarn && Math.ceil(maulBefore / beat) !== Math.ceil(this.maul / beat)) sfx.warn();
    }
    this.biteWait = Math.max(0, this.biteWait - dt);
    this.pushTimer = Math.max(0, this.pushTimer - dt);
    const zapping = this.zap > 0;

    const boosting = this.boosting && !zapping && !isBuried(this) && (goated || this.mass > 14);
    this.isBoosting = boosting;
    const turn = (4.6 - r * 0.045) * (zapping ? 1.6 : 1) * dt;
    this.angle += clamp(angleDiff(this.target, this.angle), -turn, turn);

    const speed = (zapping ? CFG.zapSpeed
      : (boosting ? CFG.boostSpeed : CFG.speed) * (goated ? CFG.goatSpeedFactor : 1)) * (this.iron > 0 ? CFG.ironSpeed : this.maul > 0 ? CFG.maulSpeed
      : isBuried(this) ? CFG.digSpeed * (this.dig < CFG.digWarn ? 0.25 : 1) : 1);
    const h = this.head;
    h.x += Math.cos(this.angle) * speed * dt;
    h.y += Math.sin(this.angle) * speed * dt;

    // Boost kostet Masse und lässt Futter fallen (im GOATED-Modus und im Sumo gratis)
    if (boosting && !goated && !EVENTS[mode].size) {
      this.dropTimer += dt;
      if (this.dropTimer > 0.15) {
        this.dropTimer = 0;
        const loss = (0.5 + this.mass * 0.003) * CFG.growth;
        this.mass -= loss;
        const t = this.segs[this.segs.length - 1];
        addFood(t.x, t.y, loss * 0.7, this.color);
      }
    }

    // Körper folgt dem Kopf
    const segs = this.segs, gap = this.spacing;
    while (segs.length < this.segCount) segs.push({ ...segs[segs.length - 1] });
    if (segs.length > this.segCount) segs.length = this.segCount;
    for (let i = 1; i < segs.length; i++) {
      const a = segs[i - 1], b = segs[i];
      const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy);
      if (d > gap) {
        b.x += dx * (d - gap) / d;
        b.y += dy * (d - gap) / d;
      }
    }

    // Windstoß verschiebt den ganzen Wurm
    if (Math.abs(this.pushX) + Math.abs(this.pushY) > 5) {
      for (const p of segs) {
        p.x += this.pushX * dt;
        p.y += this.pushY * dt;
      }
      const fade = Math.exp(-3 * dt);
      this.pushX *= fade;
      this.pushY *= fade;
    }
  }
}

function addFood(x, y, value, color) {
  if (EVENTS[mode].sumo) return;       // dort gibt es kein Futter, auch nicht von besiegten Würmern
  if (color === ELEMENTS.dig.color) color = null;      // schwarzes Futter wäre unsichtbar
  foods.push({ x, y, value, color: color || pick(FOOD_COLORS), size: 4 + Math.min(9, Math.sqrt(value) * 2.2), phase: rand(0, TAU) });
}

// Zuwachs der Gegner: 0 in Runde 1, danach jede Runde etwas mehr
const enemyBonus = () => Math.min(round - 1, CFG.enemyMaxRounds) * EVENTS[mode].enemyGrowth;
// Gegner warten anfangs länger auf ihre Fähigkeit als du, später genauso lang
const enemyCooldown = () => EVENTS[mode].cooldown ? 1 : Math.max(1, CFG.botCooldown - enemyBonus() * 0.4);

// Sumo: Alle starten im Kreis mit gleichem Abstand und Blick zur Mitte
let ringTurn = 0;
function ringPlace(i) {
  const a = ringTurn + i / CFG.worms * TAU, d = CFG.worldRadius * 0.5;
  return { x: Math.cos(a) * d, y: Math.sin(a) * d, angle: a + Math.PI };
}

function spawnBot() {
  const { sumo, element, size } = EVENTS[mode];
  // möglichst weit weg vom Spieler auftauchen
  let pos = randomPoint(CFG.worldRadius * 0.85);
  for (let i = 0; i < 20 && !sumo; i++) {
    const clear = snakes.every(s => dist2(s.head, pos) > 350 ** 2);
    if (clear && (!player || (dist2(player.head, pos) > 900 ** 2 && player.segs.every(p => dist2(p, pos) > 450 ** 2)))) break;
    pos = randomPoint(CFG.worldRadius * 0.85);
  }
  if (sumo) pos = ringPlace(snakes.length);
  const used = new Set(snakes.map(s => s.name));
  const free = BOT_NAMES.filter(n => !used.has(n));
  const bonus = enemyBonus();
  const mass = size || (Math.random() < 0.2 ? rand(150, 450) : rand(15, 100)) * (1 + bonus);
  snakes.push(new Snake(pick(free.length ? free : BOT_NAMES), element || pick(Object.keys(ELEMENTS)), pos, mass, pos.angle));
  const bot = snakes[snakes.length - 1];
  bot.cool = sumo ? rand(2, 4) : rand(3, 8);
  bot.care = Math.min(1, bot.care + bonus * 0.15);        // schaut weiter voraus
  bot.reflex = Math.min(0.9, bot.reflex + bonus * 0.15);  // weicht Einschlägen früher aus
  bot.courage = Math.min(1, bot.courage + bonus * 0.15);  // jagt häufiger
  if (sumo) bot.care = Math.max(0.85, bot.care);          // hier zählt der Windstoß, nicht das Rammen
}

function burst(x, y, color, n, power = 220) {
  for (let i = 0; i < n && particles.length < 500; i++) {
    const a = rand(0, TAU), v = rand(0.2, 1) * power;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.3, 0.8), color, size: rand(2, 6) });
  }
}

function kill(snake, killer, devoured, cause, falling = false) {
  if (!snake.alive) return;
  snake.alive = false;
  if (killer) killer.kills++;

  if (!falling) snake.segs.forEach((s, i) => { if (i % 4 === 0) burst(s.x, s.y, devoured ? '#ffd84a' : snake.color, 3); });
  if (devoured) {
    killer.grow(snake.mass);      // GOATED: die ganze Schlange wird auf einmal verschluckt
  } else {
    const n = Math.min(60, Math.ceil(snake.segs.length / 2));
    for (let i = 0; i < n; i++) {
      const s = snake.segs[Math.floor(i * snake.segs.length / n)];
      addFood(s.x + rand(-12, 12), s.y + rand(-12, 12), snake.mass * 0.7 / n, snake.color);
    }
  }

  if (snake === player) {
    sfx[falling ? 'fall' : 'die']();
    place = snakes.filter(s => s.alive).length + 1;
    deathText = cause || (devoured ? `${killer.name} war GOATED und hat dich verschluckt!`
      : killer ? `${killer.name} hat dich erwischt!` : 'Du bist gegen den Rand gekracht!');
    camera.shake = 20;
    state = 'dead';
    deadTimer = falling ? 2.3 : 1.2;     // erst fällt er noch in die Tiefe
  } else if (killer === player) {
    sfx.kill();
    camera.shake = Math.max(camera.shake, 9);
  }
}

/* ---------- Sumo: Sturz in die Schlucht ---------- */
// Nur ein Windstoß nach außen trägt einen Wurm über die Kante, von allein kann niemand hinunterfallen
function blownOut(s, d) {
  return s.pushTimer > 0 && !isSafe(s) && (s.pushX * s.head.x + s.pushY * s.head.y) / d > 60;
}

// Weggeweht fliegt ein Wurm über andere hinweg, bis er wieder freien Boden unter sich hat
function isFlying(s) {
  if (s.airborne && Math.hypot(s.pushX, s.pushY) < 120) {
    s.airborne = snakes.some(o => o !== s && o.alive && (touches(s.head, s.radius, o) || touches(o.head, o.radius, s)));
  }
  return s.airborne;
}

function fallOff(s) {
  const push = Math.hypot(s.pushX, s.pushY), v = 560;       // an der Kante bremst er ab und kippt
  falls.push({ segs: s.segs, r: s.radius, look: s.look, angle: s.angle, seed: s.name.length, spin: pick([-1, 1]) * rand(1.5, 3),
    vx: s.pushX / push * v, vy: s.pushY / push * v, slide: 0, drop: 0 });
  if (s !== player && state === 'play' && dist2(s.head, player.head) < 900 ** 2) sfx.fall();
  kill(s, s.pusher, false, `💨 ${s.pusher.name} hat dich in die Schlucht geweht!`, true);
}

// Erst rutscht der ganze Wurm über die Kante, dann stürzt er ab
function updateFalls(dt) {
  for (const f of falls) {
    if (f.drop > 0) {
      f.drop += dt;
      f.vx *= Math.exp(-3 * dt);
      f.vy *= Math.exp(-3 * dt);
    } else {
      f.slide += dt;
      if (f.slide > 0.6 || f.segs.every(p => Math.hypot(p.x, p.y) > CFG.worldRadius + f.r)) f.drop = dt;
    }
    for (const p of f.segs) {
      p.x += f.vx * dt;
      p.y += f.vy * dt;
    }
  }
  falls = falls.filter(f => f.drop < Sumo.DROP);
}

/* ================== Treffer und Fähigkeiten ================== */
function setGoat(s, seconds) {
  s.goat = Math.max(s.goat, seconds);
  s.goatMax = s.goat;
}

// Alles ab Segment i fällt ab und wird zu Futter
function sever(s, i) {
  const lost = s.segs.splice(i), before = s.mass;
  s.mass = Math.max(5, s.mass * s.segs.length / (s.segs.length + lost.length));
  s.limit = Math.max(3, s.segs.length);
  const n = Math.min(40, Math.ceil(lost.length / 2)), value = Math.max(0.3, (before - s.mass) * 0.7 / n);
  for (let k = 0; k < n; k++) {
    const p = lost[Math.floor(k * lost.length / n)];
    addFood(p.x + rand(-10, 10), p.y + rand(-10, 10), value, s.color);
    burst(p.x, p.y, s.color, 2);
  }
  if (s === player) {
    sfx.cut();
    camera.shake = Math.max(camera.shake, 10);
  }
}

// Kopf getroffen = tot, Körper getroffen = hinterer Teil ab. inside(p) prüft ein Segment.
function hitSnake(s, inside, owner, cause) {
  if (!s.alive || s === owner || untouchable(s)) return false;
  const i = s.segs.findIndex(inside);
  if (i < 0) return false;
  if (s.iron > 0) {
    // Der Eisenschild fängt alles ab
    if (time - s.lastClang > 0.3) {
      s.lastClang = time;
      FX.sparks(s.segs[i].x, s.segs[i].y, 22);
      if (s === player) sfx.clang();
    }
    return true;
  }
  if (i === 0) kill(s, owner, false, cause);
  else sever(s, i);
  return true;
}

/* ---------- Supermaul ---------- */
const mouthSize = s => s.radius * CFG.mouthSize;
const mouthPos = s => ({ x: s.head.x + Math.cos(s.angle) * s.radius, y: s.head.y + Math.sin(s.angle) * s.radius });

// Frisst ein Stück aus dem Körper, der Rest rückt nach. Am Kopf oder bei winzigem Rest ist der Gegner ganz weg.
function bite(s) {
  const m = mouthPos(s);
  for (const o of snakes) {
    if (o === s || !o.alive || untouchable(o) || isGoated(o)) continue;
    const reach = (mouthSize(s) + o.radius * 0.6) ** 2;
    let at = -1, best = reach;
    o.segs.forEach((p, i) => {
      const d = dist2(p, m);
      if (d < best) { best = d; at = i; }
    });
    if (at < 0) continue;
    s.maulTouch = time;                           // für das Knabbern
    if (o.iron > 0) {
      hitSnake(o, p => p === o.segs[at], s);      // Eisen hält auch das Supermaul ab
      continue;
    }

    const cause = `👄 ${s.name} hat dich mit dem Supermaul aufgefressen!`;
    // Zwei Supermäuler Kopf an Kopf: das größere gewinnt
    if (dist2(o.head, m) < reach && !(o.maul > 0 && o.mass > s.mass)) {
      kill(o, s, true, cause);
      if (s === player) sfx.bite();
      continue;
    }
    if (at === 0 || s.biteWait > 0) continue;

    s.biteWait = CFG.biteEvery;
    const before = o.segs.length, spot = o.segs[at];
    const eaten = o.segs.splice(at, CFG.biteSize + Math.round((powerOf(s) - 1) * 2)).length;
    const gain = o.mass * eaten / before;
    FX.crumbs(spot.x, spot.y, o.color, s.angle);
    s.lastBite = time;
    if (o.segs.length < 6) {
      kill(o, s, true, cause);
    } else {
      o.mass = Math.max(5, o.mass - gain);
      o.limit = o.segs.length;
      s.grow(gain);
    }
    if (s === player) sfx.bite();
    if (o === player && o.alive) {
      sfx.cut();
      camera.shake = Math.max(camera.shake, 8);
    }
  }
}

/* ---------- Erdtunnel ---------- */
let dives = [];            // Körper, die gerade im Loch verschwinden (nur Optik)
const digRadius = s => CFG.digRadius * reachOf(s);

function digIn(s) {
  const h = s.head;
  dives.push({ snake: s, segs: s.segs.map(p => ({ ...p })), angle: s.angle, left: 0.7 });
  FX.burrow(h.x, h.y, s.radius);
  s.dig = CFG.digTime;
  s.tunnel = s.segs.map(p => ({ x: p.x, y: p.y })).reverse();   // der Gang reicht bis zum Schwanz zurück
}

// Vorzeitig auftauchen: Der Boden bebt nur noch kurz, dann bricht er heraus
const canSurface = s => isBuried(s) && CFG.digTime - s.dig >= CFG.digMin && s.dig > CFG.digExit;
function surface(s) {
  if (canSurface(s)) s.dig = CFG.digExit;
}

// Bricht aus dem Boden: Kopf im Umkreis = tot, Körper im Umkreis = abgetrennt
function erupt(s) {
  const h = s.head, radius = digRadius(s), spot = { x: h.x, y: h.y };
  s.dig = 0;
  s.emerged = time;
  s.shield = Math.max(s.shield, CFG.graceTime);
  for (const p of s.segs) { p.x = spot.x; p.y = spot.y; }     // der Körper kriecht aus dem Loch nach
  FX.eruption(spot.x, spot.y, radius);
  if (dist2(spot, player.head) < 1300 ** 2) {
    sfx.erupt();
    camera.shake = Math.max(camera.shake, s === player ? 16 : 10);
  }
  for (const o of snakes) {
    hitSnake(o, p => dist2(p, spot) < radius ** 2, s, `🕳️ ${s.name} ist unter deinem Kopf aus der Erde gebrochen!`);
  }
  if (farmer && dist2(farmer, spot) < (radius + 60) ** 2) hurtFarmer(ELEMENTS.dig.damage * powerOf(s), s);
}

function updateDigging(dt) {
  for (const s of snakes) {
    if (!s.alive || !isBuried(s)) continue;
    const last = s.tunnel[s.tunnel.length - 1];
    if (!last || dist2(last, s.head) > 14 ** 2) s.tunnel.push({ x: s.head.x, y: s.head.y });
    s.dig -= dt;
    if (s.dig <= 0) erupt(s);
  }
  for (const d of dives) d.left -= dt;
  dives = dives.filter(d => d.left > 0);
}

/* ---------- Teleport ---------- */
let portals = [], jumps = [];    // jumps: Körper, die gerade im Eingang verschwinden (nur Optik)

// Landeplatz in Blickrichtung: möglichst weit, frei von anderen Würmern und innerhalb der Karte
const LANDINGS = [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4].map(k => [k, 0]);        // erst geradeaus, immer kürzer
for (const turn of [0.3, -0.3, 0.6, -0.6]) for (const k of [1, 0.75, 0.5]) LANDINGS.push([k, turn]);   // dann leicht zur Seite
function warpTarget(s, angle, want = Infinity) {
  const h = s.head, far = clamp(want, 120, CFG.warpRange * reachOf(s)), edge = CFG.worldRadius - s.radius - 110;
  const others = snakes.filter(o => o !== s && o.alive && !isBuried(o));
  let best = null, bestRoom = -Infinity;
  for (const [k, turn] of LANDINGS) {
    const a = angle + turn, p = { x: h.x + Math.cos(a) * far * k, y: h.y + Math.sin(a) * far * k };
    if (Math.hypot(p.x, p.y) > edge) continue;
    let room = Infinity;
    for (const o of others) for (const q of o.segs) room = Math.min(room, Math.sqrt(dist2(p, q)) - o.radius - s.radius);
    if (room > 40) return p;
    if (room > bestRoom) { bestRoom = room; best = p; }
  }
  if (best) return best;
  // Blick nach draußen: am Rand entlang bleiben
  const p = { x: h.x + Math.cos(angle) * far, y: h.y + Math.sin(angle) * far }, d = Math.hypot(p.x, p.y);
  return { x: p.x * edge / d, y: p.y * edge / d };
}

// Springt über alles hinweg und macht keinen Schaden. Der Körper kriecht aus dem Ausgang nach.
function warp(s, angle, want) {
  const from = { x: s.head.x, y: s.head.y }, to = warpTarget(s, angle, want), r = s.radius;
  jumps.push({ segs: isHidden(s) ? [] : s.segs.map(p => ({ ...p })), r, element: s.look, from, to, left: CFG.warpTime });
  portals.push({ x: from.x, y: from.y, r, age: 0, left: CFG.warpTime + 0.2, spin: 1 });
  portals.push({ x: to.x, y: to.y, r, age: 0, left: 0.6, spin: -1, snake: s });
  FX.warp(from.x, from.y, r, true);
  FX.warp(to.x, to.y, r, false);
  for (const p of s.segs) { p.x = to.x; p.y = to.y; }
  s.angle = s.target = angle;
  s.pushX = s.pushY = 0;
  s.shield = Math.max(s.shield, CFG.warpShield);    // schützt ihn und die anderen beim Landen
  if (s === player) {
    camera.glideX += from.x - to.x;                 // die Kamera gleitet hinterher statt zu springen
    camera.glideY += from.y - to.y;
  }
}

function updateWarps(dt) {
  for (const p of portals) {
    p.age += dt;
    p.left -= dt;
    // Der Ausgang bleibt offen, bis auch der Schwanz draußen ist
    const segs = p.snake && p.snake.alive ? p.snake.segs : null;
    if (segs && p.left < 0.25 && dist2(segs[segs.length - 1], p) < 1) p.left = 0.25;
  }
  portals = portals.filter(p => p.left > 0);
  for (const j of jumps) j.left -= dt;
  jumps = jumps.filter(j => j.left > 0);
}

const farmerCenter = () => ({ x: farmer.x, y: farmer.y - 60 * CFG.farmerScale });
function hitsFarmer(p, r) {
  const k = CFG.farmerScale;
  return !!farmer && Math.abs(p.x - farmer.x) < 28 * k + r && p.y > farmer.y - 125 * k - r && p.y < farmer.y + r;
}

function hurtFarmer(damage, by) {
  if (!farmer) return;
  farmer.lives -= damage;
  farmer.hurt = 0.25;
  const c = farmerCenter();
  burst(c.x, c.y, '#ff5a64', 10);
  if (farmer.lives > 0) return;

  for (let i = 0; i < CFG.farmerFood; i++) {
    const a = rand(0, TAU), d = Math.sqrt(Math.random()) * 330;
    addFood(farmer.x + Math.cos(a) * d, farmer.y + Math.sin(a) * d, rand(3, 5));
  }
  burst(c.x, c.y, '#ffd84a', 90, 520);
  farmer = null;
  farmerTimer = CFG.farmerEvery;
  camera.shake = Math.max(camera.shake, 14);
  if (by.alive) setGoat(by, CFG.farmerGoat);
  const gift = by === player && by.alive ? giveAbility(by) : null;
  if (state === 'play') {
    sfx.goat();
    showBanner('farmerBanner', by !== player ? `${by.name} hat den Bauern besiegt!`
      : '🏆 Du hast den Bauern besiegt!' + (gift ? `\nNeu: ${gift.icon} ${gift.name}\n${TOUCH ? 'Zum Wechseln antippen' : 'Mausrad: wechseln'}` : ''));
  }
}

// Schenkt eine zufällige Fähigkeit, die der Wurm noch nicht hat
function giveAbility(s) {
  const missing = Object.keys(ELEMENTS).filter(e => !s.abilities.includes(e));
  if (!missing.length) return null;
  const element = pick(missing);
  s.abilities.push(element);
  return ELEMENTS[element];
}

function selectAbility(element) {
  if (state !== 'play' || element === player.element || !player.abilities.includes(element)) return;
  player.element = element;
  sfx.swap();
}

// step = 1: nächste Fähigkeit, -1: vorherige
function cycleAbility(step) {
  const all = player.abilities;
  selectAbility(all[(all.indexOf(player.element) + step + all.length) % all.length]);
}

// Je größer der Wurm, desto stärker die Fähigkeit: Größe 20 = x1, 100 = x1.5, 450 = x2.5
const powerOf = s => clamp(1 + (Math.sqrt(s.mass) - Math.sqrt(CFG.startMass)) * CFG.powerGrowth, 1, CFG.powerMax);
const reachOf = s => 1 + (powerOf(s) - 1) * CFG.powerReach;

function dropDirt(owner, x, y, delay) {
  const type = VEGGIES.dirt;
  veggies.push({ kind: 'dirt', owner, damage: ELEMENTS.earth.damage * powerOf(owner), radius: type.radius * reachOf(owner), flight: type.flight, left: type.flight + delay,
    landed: false, fromX: x, fromY: y, x, y });
}

// distance braucht nur der Teleport der Gegner, sonst springt er so weit wie möglich
function useAbility(s, aimAngle, distance) {
  if (!canUse(s)) return false;
  const h = s.head, el = ELEMENTS[s.element], damage = el.damage * powerOf(s), reach = reachOf(s);
  s.coolMax = s.cool = (EVENTS[mode].cooldown || el.cooldown) * (s === player ? 1 : enemyCooldown());

  if (s.element === 'fire') {
    const c = Math.cos(aimAngle), n = Math.sin(aimAngle), r = (13 + s.radius * 0.35) * reach;
    fireballs.push({ x: h.x + c * s.radius, y: h.y + n * s.radius, vx: c * CFG.fireSpeed, vy: n * CFG.fireSpeed,
      r, damage, left: CFG.fireRange / CFG.fireSpeed, owner: s });
  } else if (s.element === 'zap') {
    s.zap = CFG.zapTime * reach;
    s.ramHit = false;
  } else if (s.element === 'iron') {
    s.iron = CFG.ironTime * reach;
    s.ramHit = false;
  } else if (s.element === 'dig') {
    digIn(s);
  } else if (s.element === 'warp') {
    warp(s, aimAngle, distance);
  } else if (s.element === 'heal') {
    s.heal = s.healMax = CFG.healTime * reach;
    FX.heal(s);
  } else if (s.element === 'maul') {
    s.maul = CFG.maulTime * reach;
    s.biteWait = 0;
    s.ramHit = false;
  } else if (s.element === 'ghost') {
    s.ghost = CFG.ghostTime * reach;
    s.ramHit = false;
  } else if (s.element === 'wind') {
    const radius = CFG.windRadius * reach;
    waves.push({ x: h.x, y: h.y, radius, left: 0.5 });
    FX.wind(h.x, h.y, radius);
    for (const o of snakes) {
      if (o === s || !o.alive || untouchable(o) || o.iron > 0) continue;
      const near = o.segs.reduce((a, b) => dist2(b, h) < dist2(a, h) ? b : a);
      const d = Math.sqrt(dist2(near, h));
      if (d > radius) continue;
      // Liegt der Kopf im Radius, zählt seine Richtung, sonst das nächste Körperteil
      const a = headingTo(h, dist2(o.head, h) < radius ** 2 ? o.head : near), force = CFG.windForce * reach * (1 - 0.4 * d / radius);
      o.pushX = Math.cos(a) * force;
      o.pushY = Math.sin(a) * force;
      o.pusher = s;
      o.pushTimer = 1.2;
      o.airborne = !!EVENTS[mode].sumo;
    }
    if (farmer && dist2(farmerCenter(), h) < (radius + 60) ** 2) hurtFarmer(damage, s);
  } else {
    const targets = snakes.filter(o => o !== s && o.alive && !isHidden(o) && dist2(o.head, h) < CFG.earthRange ** 2)
      .sort((a, b) => dist2(a.head, h) - dist2(b.head, h)).slice(0, CFG.earthTargets);
    for (const o of targets) {
      const lead = (o.isBoosting ? CFG.boostSpeed : CFG.speed) * VEGGIES.dirt.flight * rand(0.7, 1);
      const x = o.head.x + Math.cos(o.angle) * lead, y = o.head.y + Math.sin(o.angle) * lead;
      dropDirt(s, x, y, 0);
      for (let i = 1; i < 3; i++) dropDirt(s, x + rand(-130, 130), y + rand(-130, 130), i * 0.15);
    }
    if (farmer && dist2(farmerCenter(), h) < CFG.earthRange ** 2) {
      for (let i = 0; i < 3; i++) dropDirt(s, farmer.x + rand(-40, 40), farmer.y - rand(60, 140), i * 0.15);
    }
  }
  if (state === 'play' && dist2(h, player.head) < 900 ** 2) sfx[s.element]();
  return true;
}

function updateAbilities(dt) {
  updateDigging(dt);
  updateWarps(dt);
  for (const b of fireballs) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.left -= dt;
    FX.flame(b);
    if (hitsFarmer(b, b.r)) {
      hurtFarmer(b.damage, b.owner);
      b.left = 0;
    }
    for (const s of snakes) {
      if (b.left <= 0) break;
      const reach = (b.r + s.radius * 0.9) ** 2;
      if (hitSnake(s, p => dist2(p, b) < reach, b.owner, `🔥 Der Feuerball von ${b.owner.name} hat dich am Kopf getroffen!`)) b.left = 0;
    }
    if (b.left <= 0) {
      FX.explosion(b.x, b.y, b.r);
      if (dist2(b, player.head) < 900 ** 2) sfx.boom();
    }
  }
  fireballs = fireballs.filter(b => b.left > 0);

  for (const s of snakes) {
    // Blitz, Eisen, Geist und Supermaul treffen den Bauern bei Berührung, einmal pro Einsatz
    if (s.alive && (s.zap > 0 || s.iron > 0 || s.maul > 0 || s.ghost > 0) && !s.ramHit && hitsFarmer(s.head, s.radius)) {
      s.ramHit = true;
      hurtFarmer(ELEMENTS[activeElement(s)].damage * powerOf(s), s);
    }
  }
  for (const s of snakes) if (s.heal > 0) FX.spores(s);
  for (const s of snakes) if (s.zap > 0) FX.sparks(pick(s.segs).x, pick(s.segs).y, 1, '#a9c8ff', 260);
  for (const w of waves) w.left -= dt;
  waves = waves.filter(w => w.left > 0);
}

/* ================== KI der Gegner ================== */
const headingTo = (from, to) => Math.atan2(to.y - from.y, to.x - from.x);

function nearest(bot, range, test) {
  let found = null, best = range * range;
  for (const s of snakes) {
    if (s === bot || !s.alive || isHidden(s)) continue;
    const d = dist2(s.head, bot.head);
    if (d < best && test(s)) { best = d; found = s; }
  }
  return found;
}

// Punkt vor dem Kopf des Opfers, um ihm den Weg abzuschneiden
function cutOff(bot, prey, base, factor) {
  const lead = base + Math.sqrt(dist2(bot.head, prey.head)) * factor;
  return { x: prey.head.x + Math.cos(prey.angle) * lead, y: prey.head.y + Math.sin(prey.angle) * lead };
}

// Sind nur noch wenige übrig, suchen sie sich auf der ganzen Karte
const huntRange = () => snakes.length <= 6 ? CFG.worldRadius * 2 : 700;

function choosePrey(bot) {
  if (Math.random() > bot.courage) return null;
  return nearest(bot, huntRange(), s => !isSafe(s) &&
    snakes.filter(o => o !== bot && o.prey === s).length < CFG.maxHunters);
}

function botAbility(bot) {
  if (bot.cool > 0 || bot.shield > 0 || Math.random() > 0.2) return;
  if (EVENTS[mode].sumo) return sumoWind(bot);
  const h = bot.head, el = bot.element;
  const inFront = (p, width) => Math.abs(angleDiff(headingTo(h, p), bot.angle)) < width;
  const boss = farmer && dist2(farmerCenter(), h) < 600 ** 2 ? farmerCenter() : null;

  if (el === 'fire') {
    const foe = nearest(bot, 600, s => s.shield <= 0 && s.iron <= 0 && inFront(s.head, 0.6));
    if (foe) {
      const lead = Math.sqrt(dist2(foe.head, h)) / CFG.fireSpeed * CFG.speed;
      const aim = { x: foe.head.x + Math.cos(foe.angle) * lead, y: foe.head.y + Math.sin(foe.angle) * lead };
      useAbility(bot, headingTo(h, aim) + rand(-0.15, 0.15));
    } else if (boss && inFront(boss, 1)) {
      useAbility(bot, headingTo(h, boss));
    }
  } else if (el === 'zap') {
    if (boss || nearest(bot, 350, s => beats(s, bot)) ||
        (bot.prey && dist2(bot.prey.head, h) < 500 ** 2)) useAbility(bot);
  } else if (el === 'wind') {
    if ((boss && dist2(boss, h) < CFG.windRadius ** 2) || nearest(bot, CFG.windRadius * 0.6, s => s.shield <= 0)) useAbility(bot);
  } else if (el === 'warp') {
    // Weg von Stärkeren, Feuerbällen und Einschlägen, sonst dem Opfer vor die Nase
    const threat = nearest(bot, 380, s => beats(s, bot) || (s.maul > 0 && !isGoated(bot)));
    const shot = fireballs.find(b => b.owner !== bot && dist2(b, h) < 260 ** 2) ||
      veggies.find(v => v.owner !== bot && v.left < CFG.warnTime * bot.reflex && dist2(v, h) < v.radius ** 2);
    if (threat) useAbility(bot, headingTo(threat.head, h) + rand(-0.4, 0.4));
    else if (shot) useAbility(bot, bot.angle + rand(-0.6, 0.6));
    else if (bot.prey && dist2(bot.prey.head, h) < 700 ** 2) {
      const goal = cutOff(bot, bot.prey, 240 + bot.prey.radius * 2, 0);
      useAbility(bot, headingTo(h, goal), Math.sqrt(dist2(h, goal)));
    }
  } else if (el === 'heal') {
    useAbility(bot);                 // Wachsen lohnt sich immer
  } else if (el === 'dig') {
    // Merkt sich vor dem Abtauchen ein Ziel, denn unten sieht auch er niemanden
    const threat = nearest(bot, 350, s => beats(s, bot)), foe = nearest(bot, 750, s => !isSafe(s));
    if (!threat && !foe && !boss) return;
    if (threat) bot.digGoal = { x: h.x * 2 - threat.head.x, y: h.y * 2 - threat.head.y };
    else bot.digGoal = foe ? cutOff(bot, foe, 250, 0.5) : { x: farmer.x, y: farmer.y };
    useAbility(bot);
  } else if (el === 'maul') {
    if (boss || nearest(bot, 380, s => !isSafe(s) && s.iron <= 0)) useAbility(bot);
  } else if (el === 'ghost') {
    // Zum Fliehen, Anschleichen oder um den Bauern zu überraschen
    if (boss || nearest(bot, 380, s => beats(s, bot)) ||
        (bot.prey && dist2(bot.prey.head, h) < 420 ** 2)) useAbility(bot);
  } else if (el === 'iron') {
    // Schild hoch, wenn wirklich etwas droht oder der Bauer zum Rammen nah ist
    const danger = nearest(bot, 330, s => beats(s, bot)) ||
      fireballs.some(b => b.owner !== bot && dist2(b, h) < 330 ** 2) ||
      veggies.some(v => v.owner !== bot && v.left < CFG.warnTime && bot.segs.some(p => dist2(p, v) < v.radius ** 2));
    if (danger || (boss && dist2(boss, h) < 260 ** 2)) useAbility(bot);
  } else if (boss || nearest(bot, CFG.earthRange * 0.8, s => s.shield <= 0)) {
    useAbility(bot);
  }
}

// Wählt die freie Richtung, die am nächsten am Wunschziel liegt
const DETOURS = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3, 3.1];
function avoidBodies(bot) {
  const h = bot.head, r = bot.radius;
  const look = (120 + r * 2.5 + (bot.boosting ? 70 : 0) + (bot.zap > 0 ? 170 : 0)) * bot.care;
  const blocks = [];
  const add = (x, y, size) => {
    const dx = x - h.x, dy = y - h.y;
    if (dx * dx + dy * dy < (look + size) ** 2) blocks.push({ dx, dy, size: size + r + 8 });
  };
  for (const s of snakes) {
    if (s === bot || !s.alive || isHidden(s)) continue;
    for (const p of s.segs) add(p.x, p.y, s.radius);
    // Wo der fremde Kopf gleich sein wird
    for (const ahead of [40, 80]) add(s.head.x + Math.cos(s.angle) * ahead, s.head.y + Math.sin(s.angle) * ahead, s.radius);
  }
  if (!blocks.length) return;

  let best = -Infinity, choice = bot.target;
  for (const detour of DETOURS) {
    const a = bot.target + detour, c = Math.cos(a), n = Math.sin(a);
    let free = look;
    for (const b of blocks) {
      const along = b.dx * c + b.dy * n;
      if (along > 0 && along < free && Math.abs(b.dx * n - b.dy * c) < b.size) free = along;
    }
    const score = free / look * 3 - Math.abs(detour) * 0.4 - Math.abs(angleDiff(a, bot.angle)) * 0.15;
    if (score > best) { best = score; choice = a; }
  }
  bot.target = choice;
}

/* ---------- Sumo: Gegner stellen sich zwischen Mitte und Opfer und pusten es nach außen ---------- */
function sumoWind(bot) {
  const h = bot.head;
  for (const s of snakes) {
    if (s === bot || !s.alive || untouchable(s)) continue;
    const d = Math.sqrt(dist2(s.head, h));
    if (d > CFG.windRadius) continue;
    const a = headingTo(h, s.head), far = CFG.windForce / 3 * (1 - 0.4 * d / CFG.windRadius);
    const out = Math.hypot(s.head.x + Math.cos(a) * far, s.head.y + Math.sin(a) * far) > CFG.worldRadius;
    const outward = Math.cos(angleDiff(a, Math.atan2(s.head.y, s.head.x))) > 0.4;
    // Sicherer Treffer, ein Stück weiter nach außen, oder jemand rückt ihm zu dicht auf die Pelle
    if (out || Math.random() < (outward ? 0.7 : d < 180 ? 0.15 : 0)) return useAbility(bot);
  }
}

function sumoTarget(bot, dt) {
  const h = bot.head, far = Math.hypot(h.x, h.y), R = CFG.worldRadius;
  const bold = snakes.length <= 6;     // zum Schluss gehen alle volles Risiko, sonst zieht sich die Runde
  bot.huntTimer -= dt;
  if (bot.huntTimer <= 0 || !bot.prey || !bot.prey.alive) {
    // Lohnend ist, wer nah ist und nah am Abgrund steht
    const worth = s => Math.sqrt(dist2(s.head, h)) - Math.hypot(s.head.x, s.head.y) * 0.6 + snakes.filter(o => o !== bot && o.prey === s).length * 250;
    bot.prey = snakes.filter(s => s !== bot && s.alive).reduce((a, b) => !a || worth(b) < worth(a) ? b : a, null);
    bot.huntTimer = rand(2, 5);
  }
  // Zu nah am Abgrund: zurück zur Mitte, mit Gegnern in der Nähe so schnell wie möglich
  if (far > R - (bold ? 90 : 160) || (!bold && far > R * 0.7 && bot.cool > 0.5)) {
    bot.target = headingTo(h, { x: 0, y: 0 }) + rand(-0.3, 0.3);
    bot.boosting = !!nearest(bot, 550, () => true) && bot.care > 0.6;
    return;
  }
  const p = bot.prey && bot.prey.head;
  if (!p) {
    bot.target = bot.angle + rand(-0.6, 0.6);
    return;
  }
  const d = Math.hypot(p.x, p.y) || 1, inside = Math.min(d, 170);
  bot.target = headingTo(h, { x: p.x - p.x / d * inside, y: p.y - p.y / d * inside }) + rand(-0.15, 0.15);
  bot.boosting = dist2(p, h) > (bold ? 200 : 300) ** 2 && (bold || (bot.cool < 0.8 && Math.random() < bot.courage * 0.7));
}

function thinkBot(bot, dt) {
  chooseTarget(bot, dt);
  if (!isGoated(bot) && bot.maul <= 0 && !isBuried(bot)) avoidBodies(bot);   // GOATED und Supermaul fressen alles im Weg
}

function chooseTarget(bot, dt) {
  const h = bot.head, r = bot.radius;
  bot.boosting = false;

  if (EVENTS[mode].sumo) return sumoTarget(bot, dt);

  // Unter der Erde: zum gemerkten Ziel graben und dem Rand fernbleiben
  if (isBuried(bot)) {
    const nearEdge = Math.hypot(h.x, h.y) > CFG.worldRadius - 250;
    bot.target = headingTo(h, nearEdge || !bot.digGoal ? { x: 0, y: 0 } : bot.digGoal);
    return;
  }
  // Bebt der Boden unter ihm, flieht er
  for (const s of snakes) {
    if (s !== bot && isBuried(s) && s.dig < CFG.digWarn * bot.reflex && bot.iron <= 0 &&
        dist2(s.head, h) < (digRadius(s) + r + 25) ** 2) {
      bot.target = headingTo(s.head, h);
      bot.boosting = true;
      return;
    }
  }

  // 1. Aus den Einschlagflächen des Bauern flüchten
  for (const v of veggies) {
    if (bot.iron <= 0 && v.owner !== bot && v.left < CFG.warnTime * bot.reflex && dist2(v, h) < (v.radius + r + 25) ** 2) {
      bot.target = headingTo(v, h);
      bot.boosting = true;
      return;
    }
  }

  // 2. Rand meiden
  if (Math.hypot(h.x, h.y) > CFG.worldRadius - (isShrinking() ? 280 : 200) - r) {
    bot.target = Math.atan2(-h.y, -h.x) + rand(-0.4, 0.4);
    return;
  }

  // 3. Vor stärkeren GOATED-Schlangen fliehen
  const threat = bot.iron > 0 ? null : nearest(bot, 480, s => beats(s, bot) ||
    (s.maul > 0 && !isGoated(bot) && dist2(s.head, h) < 300 ** 2 && !(bot.maul > 0 && bot.mass > s.mass)));
  if (threat) {
    bot.target = headingTo(threat.head, h) + rand(-0.3, 0.3);
    bot.boosting = Math.random() < 0.6;
    return;
  }

  // Supermaul offen: auf das nächste Körperstück eines Gegners zuhalten
  if (bot.maul > 0) {
    const meal = nearest(bot, 700, s => !isSafe(s) && s.iron <= 0);
    if (meal) {
      bot.target = headingTo(h, meal.segs.reduce((a, b) => dist2(b, h) < dist2(a, h) ? b : a));
      bot.boosting = bot.mass > 30;
      return;
    }
  }

  // Mit Blitztempo, Eisenschild oder unsichtbar den Bauern rammen
  if (farmer && !bot.ramHit && dist2(farmerCenter(), h) < (bot.zap > 0 ? 700 : bot.ghost > 0 || bot.maul > 0 ? 600 : bot.iron > 0 ? 350 : 0) ** 2) {
    bot.target = headingTo(h, farmerCenter());
    return;
  }

  // 4. Selbst GOATED: alles jagen, was schwächer ist
  if (isGoated(bot)) {
    const victim = nearest(bot, 1300, s => s.shield <= 0 && s.iron <= 0 && beats(bot, s));
    if (victim) {
      bot.target = headingTo(h, cutOff(bot, victim, 0, 0.35));
      bot.boosting = true;
      return;
    }
  }

  // 5. Opfer wählen: einige Sekunden jagen, dann kurz fressen
  bot.huntTimer -= dt;
  if (bot.huntTimer <= 0) {
    bot.prey = bot.prey ? null : choosePrey(bot);
    bot.huntTimer = bot.prey ? rand(4, 8) : rand(...CFG.huntPause);
  }
  if (bot.prey && (!bot.prey.alive || isSafe(bot.prey) || isHidden(bot.prey) || dist2(bot.prey.head, h) > (huntRange() + 250) ** 2)) {
    bot.prey = null;
    bot.huntTimer = rand(0.3, 1);
  }

  // 6. Opfer überholen und ihm den Weg abschneiden
  if (bot.prey) {
    bot.target = headingTo(h, cutOff(bot, bot.prey, CFG.huntLead + bot.prey.radius * 2, 0.6));
    bot.boosting = bot.mass > 18 && dist2(bot.prey.head, h) < 550 ** 2;
    return;
  }

  // 7. Lohnendstes Futter suchen
  let food = null, bestScore = 0;
  for (const f of foods) {
    const d = dist2(f, h);
    if (d > 450 ** 2) continue;
    const off = Math.abs(angleDiff(headingTo(h, f), bot.angle));
    if (off > 1.5 && d < 120 ** 2) continue;   // sonst kreist der Bot endlos darum
    const score = f.value / (60 + Math.sqrt(d)) / (1 + off);
    if (score > bestScore) { bestScore = score; food = f; }
  }
  if (food) {
    bot.target = headingTo(h, food);
    bot.boosting = food.value > 3 && bot.mass > 40;
  } else {
    bot.target = bot.angle + rand(-0.6, 0.6);
  }
}

/* ================== Bauer ================== */
function showBanner(id, text) {
  const b = $(id);
  b.textContent = text;
  b.classList.remove('show');
  void b.offsetWidth;              // Animation neu starten
  b.classList.add('show');
}

// Wie viel stärker der Bauer in dieser Runde ist, z. B. 1.25 bei +25 %
const farmerPlus = perRound => 1 + Math.min(round - 1, CFG.farmerMaxRounds) * perRound;
const farmerLives = () => Math.round(CFG.farmerLives * farmerPlus(CFG.farmerMoreLives));

// Holt zum Wurf aus. Losgelassen wird erst mitten in der Bewegung (releaseVeggie).
function throwVeggie() {
  const near = snakes.filter(s => s.alive && !isHidden(s) && dist2(s.head, farmer) < CFG.farmerRange ** 2);
  if (!near.length) return false;
  const aimed = near.includes(player) && Math.random() < 0.35 ? player : pick(near);
  farmer.held = { kind: pick(FARMER_KINDS), aimed };
  farmer.arm = THROW_TIME;
  farmer.look = Math.atan2(aimed.head.x - farmer.x, aimed.head.y - farmer.y);
  farmer.face = aimed.head.x < farmer.x ? -1 : 1;
  return true;
}

const THROW_TIME = 0.5;
function releaseVeggie() {
  const { kind, aimed } = farmer.held, type = VEGGIES[kind];
  farmer.held = null;
  const speed = aimed.isBoosting ? CFG.boostSpeed : CFG.speed;
  const lead = speed * type.flight * rand(0.7, 1.05);
  veggies.push({
    kind, radius: type.radius * farmerPlus(CFG.farmerMoreArea), flight: type.flight, left: type.flight, landed: false,
    fromX: farmer.x + Math.sin(farmer.yaw) * 60, fromY: farmer.y + Math.cos(farmer.yaw) * 30, fromH: 105 * CFG.farmerScale,
    x: aimed.head.x + Math.cos(aimed.angle) * lead + rand(-35, 35),
    y: aimed.head.y + Math.sin(aimed.angle) * lead + rand(-35, 35),
  });
}

function updateFarmer(dt) {
  farmerTimer -= dt;
  if (farmerTimer <= 0) {
    if (farmer) {
      burst(farmer.x, farmer.y - 40, '#d8c9a0', 30);
      farmer = null;
      farmerTimer += CFG.farmerEvery;
    } else {
      farmer = { x: 0, y: 0, target: null, retarget: 0, throwIn: 1.5, arm: 0, face: 1, yaw: 0, look: 0, moving: false,
        lives: farmerLives(), maxLives: farmerLives(), held: null, hurt: 0 };
      farmerTimer += CFG.farmerStay;
      burst(0, -40, '#d8c9a0', 30);
      if (state === 'play') {
        sfx.farmer();
        showBanner('farmerBanner', `👨‍🌾 Der Bauer kommt! ❤️ ${farmer.lives}`);
      }
    }
  }

  if (farmer) {
    const f = farmer;
    f.arm = Math.max(0, f.arm - dt);
    if (f.held && f.arm <= THROW_TIME * 0.45) releaseVeggie();
    f.hurt = Math.max(0, f.hurt - dt);
    f.retarget -= dt;
    if (!f.target || !f.target.alive || isHidden(f.target) || f.retarget <= 0) {
      f.retarget = 5;
      const alive = snakes.filter(s => s.alive && !isHidden(s)).sort((a, b) => dist2(a.head, f) - dist2(b.head, f));
      f.target = alive.includes(player) && Math.random() < 0.3 ? player : alive[0];
    }
    f.moving = false;
    if (f.target) {
      const dx = f.target.head.x - f.x, dy = f.target.head.y - f.y, d = Math.hypot(dx, dy);
      f.moving = d > 220;
      if (!f.arm) f.look = Math.atan2(dx, dy);
      if (d > 220) {
        const speed = CFG.farmerSpeed * farmerPlus(CFG.farmerMoreSpeed);
        f.x += dx / d * speed * dt;
        f.y += dy / d * speed * dt;
        if (!f.arm) f.face = dx < 0 ? -1 : 1;
      }
    }
    f.yaw += angleDiff(f.look, f.yaw) * Math.min(1, dt * (f.arm ? 14 : 5));
    f.throwIn -= dt;
    if (f.throwIn <= 0) f.throwIn = throwVeggie() ? Math.max(THROW_TIME, CFG.throwEvery * rand(0.7, 1.3) / farmerPlus(CFG.farmerMoreThrows)) : 0.2;
  }

  for (const v of veggies) {
    v.left -= dt;
    if (v.left > 0) continue;
    if (!v.landed) {
      v.landed = true;
      FX.impact(v.kind, v.x, v.y, v.radius);
      if (dist2(v, player.head) < 900 ** 2) {
        sfx[v.kind === 'dirt' ? 'thud' : 'splat']();
        camera.shake = Math.max(camera.shake, 5);
      }
      if (v.owner && hitsFarmer(v, v.radius)) hurtFarmer(v.damage, v.owner);
    }
    // Gilt auch im GOATED-Modus: Kopf in der Fläche = tot, Körper in der Fläche = abgetrennt
    const cause = v.owner ? `🪨 Der Erdregen von ${v.owner.name} hat dich am Kopf getroffen!` : '👨‍🌾 Der Bauer hat dich am Kopf getroffen!';
    for (const s of snakes) hitSnake(s, p => dist2(p, v) < v.radius ** 2, v.owner || null, cause);
  }
  veggies = veggies.filter(v => v.left > -CFG.zoneLinger);
}

/* ================== Spielschritt ================== */
function updateGoat(dt) {
  if (!EVENTS[mode].goat) return;
  for (const s of snakes) {
    if (s.goat > 0) {
      s.goat = Math.max(0, s.goat - dt);
      if (s.goat === 0) {
        s.shield = Math.max(s.shield, CFG.graceTime);
        if (s === player) sfx.goatEnd();
      }
    }
    if (s === player) continue;
    s.goatWait -= dt;
    if (s.goatWait <= 0) {
      if (snakes.filter(o => o !== player && isGoated(o)).length < CFG.botGoatMax) {
        setGoat(s, CFG.goatDuration);
        s.goatWait = rand(...CFG.botGoatEvery);
        if (state === 'play' && dist2(s.head, player.head) < 900 ** 2) sfx.danger();
      } else {
        s.goatWait = rand(3, 8);
      }
    }
  }

  if (state !== 'play') return;
  cycle += dt;
  if (cycle >= CFG.goatEvery) {
    cycle -= CFG.goatEvery;
    setGoat(player, CFG.goatDuration);
    sfx.goat();
    camera.shake = 10;
    showBanner('banner', '🐐 GOATED!');
  }
}

function controlPlayer() {
  const k = input.keys;
  const dir = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
  if (dir) {
    player.target = player.angle + dir * 1.2;
    input.x = Math.cos(player.angle);   // nach dem Loslassen geradeaus weiter
    input.y = Math.sin(player.angle);
  } else if (Math.hypot(input.x, input.y) > 0.01) {
    player.target = Math.atan2(input.y, input.x);
  }
  player.boosting = input.mouseBoost || input.btnBoost || k.has('Space');
}

function touches(head, r, other) {
  const reach = (r + other.radius) * 0.85;
  return other.segs.some(p => dist2(head, p) < reach * reach);
}

function collide() {
  // GOATED-Schlangen fressen zuerst: Kopf an Körper und Körper an Kopf zählen beide
  for (const s of snakes) {
    if (!s.alive || !isGoated(s) || isBuried(s)) continue;
    for (const o of snakes) {
      if (o === s || !o.alive || untouchable(o)) continue;
      if (touches(s.head, s.radius, o) || touches(o.head, o.radius, s)) {
        const winner = beats(s, o) ? s : o;
        const loser = winner === s ? o : s;
        if (loser.iron > 0) continue;      // Eisen schützt auch vor der GOATED-Kraft
        kill(loser, winner, true);
        if (!s.alive) break;
      }
    }
  }

  for (const s of snakes) if (s.alive && s.maul > 0) bite(s);

  for (const s of snakes) {
    if (!s.alive) continue;
    const h = s.head, d = Math.hypot(h.x, h.y), limit = CFG.worldRadius - s.radius;
    if (d > limit) {
      const { sumo } = EVENTS[mode];
      if (sumo && blownOut(s, d)) {
        if (d > CFG.worldRadius) {
          fallOff(s);
          continue;
        }
      } else if (sumo || isSafe(s)) {      // im Sumo hält einen die Kante auf
        h.x *= limit / d;
        h.y *= limit / d;
      } else {
        const blown = s.pushTimer > 0;
        kill(s, blown ? s.pusher : null, false, blown ? `💨 ${s.pusher.name} hat dich gegen den Rand geweht!` : undefined);
        continue;
      }
    }
    if (isSafe(s) || isFlying(s) || s.maul > 0) continue;      // das Supermaul frisst sich durch Körper hindurch
    for (const o of snakes) {
      if (o === s || !o.alive || untouchable(o) || o.airborne) continue;
      if (s.iron > 0 && isGoated(o)) continue;   // gegen normale Würmer hilft der Schild nicht
      if (touches(h, s.radius, o)) {
        // Kopf an Kopf: die größere Schlange gewinnt
        const headOn = dist2(h, o.head) < ((s.radius + o.radius) * 0.85) ** 2;
        const wins = s.mass > o.mass || (s.mass === o.mass && Math.random() < 0.5);     // gleich groß: Zufall
        if (headOn && wins && !isSafe(o)) kill(o, s, false);
        else kill(s, o, false);
        if (!s.alive) break;
      }
    }
  }
}

/* ---------- Map zieht sich zusammen ---------- */
let roundTime = 0;            // Sekunden seit Rundenbeginn
const isShrinking = () => { const z = EVENTS[mode].shrink; return !!z && roundTime >= z.after && roundTime < z.after + z.time; };
/* Countdown davor, Horn zum Start, dann Herzschlag (am Ende doppelt so schnell) und ein Schlag, wenn die Map klein ist */
function zoneSounds(before, z) {
  const end = z.after + z.time, now = roundTime, left = Math.ceil(z.after - now);
  if (left > 0) {
    if (left <= 5 && left !== Math.ceil(z.after - before)) sfx.zoneTick(left);
  } else if (before < z.after) sfx.zone();
  else if (now < end) {
    const beat = end - now < 15 ? 2.5 : 5;
    if (Math.floor((now - z.after) / beat) !== Math.floor((before - z.after) / beat)) sfx.zonePulse();
  } else if (before < end) sfx.zoneEnd();
}

function updateZone(dt) {
  const event = EVENTS[mode], z = event.shrink;
  if (!z || state === 'won') return;
  const before = roundTime;
  roundTime += dt;
  if (state === 'play') zoneSounds(before, z);
  if (roundTime < z.after) return;
  if (before < z.after && state === 'play') {
    showBanner('farmerBanner', '⚠️ Die Map zieht sich zusammen!');
  }
  CFG.worldRadius = event.worldRadius + (z.to - event.worldRadius) * Math.min(1, (roundTime - z.after) / z.time);
  CFG.food = Math.round(event.food * (CFG.worldRadius / event.worldRadius) ** 2);     // gleich dicht wie vorher
  foods = foods.filter(f => f.x * f.x + f.y * f.y < (CFG.worldRadius - 10) ** 2);
}

function eatFood(dt) {
  for (const s of snakes) {
    if (!s.alive || isBuried(s)) continue;          // unter der Erde gibt es kein Futter
    const h = s.head, r = s.radius, pull = r + (isGoated(s) || s.maul > 0 ? 130 : 45);
    for (const f of foods) {
      if (f.eaten) continue;
      const dx = h.x - f.x, dy = h.y - f.y;
      if (Math.abs(dx) > pull || Math.abs(dy) > pull) continue;
      const d = Math.hypot(dx, dy);
      if (d < r + f.size) {
        f.eaten = true;
        s.grow(f.value);
        if (s === player) sfx.eat(f.value);
      } else if (d < pull) {
        const step = Math.min(d, 420 * dt);
        f.x += dx / d * step;
        f.y += dy / d * step;
      }
    }
  }
  foods = foods.filter(f => !f.eaten);
  while (foods.length < CFG.food) {
    const p = randomPoint(CFG.worldRadius - 30);
    addFood(p.x, p.y, rand(0.6, 1.6));
  }
}

// Berührt ein offenes Supermaul einen anderen Wurm, knabbert es im Bisstakt. Jeder echte Biss gibt den Takt neu vor.
// Fremde Mäuler hört man in der Nähe, je weiter weg, desto leiser
let nibbleWait = 0;
function maulSound(dt) {
  let near = 0, eater = null;
  if (state === 'play') {
    for (const s of snakes) {
      const loud = !s.alive || s.maul <= 0 || s.maulTouch !== time ? 0 : s === player ? 1 : 0.7 * (1 - Math.sqrt(dist2(s.head, player.head)) / 900);
      if (loud > near) { near = loud; eater = s; }
    }
  }
  nibbleWait -= dt;
  if (!eater || (nibbleWait > 0 && eater.lastBite !== time)) return;
  nibbleWait = CFG.biteEvery;
  nibble(near);
}

function update(dt) {
  time += dt;
  updateGoat(dt);
  updateZone(dt);
  if (state === 'play' || state === 'won') controlPlayer();
  if (state === 'won') {
    wonTimer -= dt;
    if (wonTimer <= 0) {
      round++;
      startRound();
      return;
    }
  } else if (state === 'dead') {
    deadTimer -= dt;
    if (deadTimer <= 0) showGameOver();
  }

  for (const s of snakes) {
    if (s !== player) {
      s.think -= dt;
      if (s.think <= 0) {
        const wait = rand(0.08, 0.16);
        s.think = wait;
        thinkBot(s, wait);
        botAbility(s);
      }
    }
    s.move(dt);
  }
  collide();
  updateAbilities(dt);
  updateFarmer(dt);
  updateFalls(dt);
  maulSound(dt);
  snakes = snakes.filter(s => s.alive);
  eatFood(dt);

  // Niemand respawnt: Wer als Letzter übrig ist, kommt in die nächste Runde
  if (state === 'play' && snakes.length === 1) {
    state = 'won';
    wonTimer = 3;
    player.shield = 4;
    saveRecords();
    sfx.win();
    showBanner('roundBanner', `🏆 Runde ${round} gewonnen!${EVENTS[mode].keepOnWin ? `\n${player.abilities.map(e => ELEMENTS[e].icon).join(' ')} und Größe ${Math.floor(player.mass)} bleiben` : EVENTS[mode].winSize ? `\n+${EVENTS[mode].winSize} Größe!` : ''}`);
  }

  for (const s of snakes) {
    if (isGoated(s) && !isHidden(s) && Math.random() < 0.5) {
      const p = pick(s.segs);
      burst(p.x, p.y, '#ffe27a', 1, 90);
    }
  }
  FX.update(dt);
  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  particles = particles.filter(p => p.life > 0);

  const glide = Math.exp(-11 * dt);
  camera.glideX *= glide;
  camera.glideY *= glide;
  camera.x = player.head.x + camera.glideX;
  camera.y = player.head.y + camera.glideY;
  const view = Math.min(1.15, Math.max(innerWidth, innerHeight) / 1300);
  const zoom = view * clamp(1.15 - player.radius * 0.012, 0.6, 1.1);
  camera.zoom += (zoom - camera.zoom) * Math.min(1, dt * 2);
  camera.shake = Math.max(0, camera.shake - dt * 30);
}

/* ================== Zeichnen ================== */
const canvas = $('game'), ctx = canvas.getContext('2d');
const mapCtx = $('minimap').getContext('2d');
let dpr = 1;
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
}
addEventListener('resize', resize);
resize();

// Leuchtende Futterpunkte einmal vorzeichnen, das spart viel Rechenzeit
const glow = {};
for (const c of [...FOOD_COLORS, ...Object.values(ELEMENTS).map(e => e.color)]) {
  const g = document.createElement('canvas');
  g.width = g.height = 64;
  const x = g.getContext('2d'), grad = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, '#fff');
  grad.addColorStop(0.25, c);
  grad.addColorStop(0.45, c + '66');
  grad.addColorStop(1, c + '00');
  x.fillStyle = grad;
  x.fillRect(0, 0, 64, 64);
  glow[c] = g;
}

function drawBackground(view) {
  if (EVENTS[mode].sumo) return Sumo.draw(ctx, view, CFG.worldRadius, falls);
  const size = 46, h = size * Math.sqrt(3) / 2;
  ctx.fillStyle = '#18213a';
  ctx.beginPath();
  for (let row = Math.floor(view.t / h); row * h < view.b + size; row++) {
    const shift = row % 2 ? size / 2 : 0;
    for (let col = Math.floor(view.l / size) - 1; col * size < view.r + size; col++) {
      const x = col * size + shift, y = row * h;
      ctx.moveTo(x + 17, y);
      ctx.arc(x, y, 17, 0, TAU);
    }
  }
  ctx.fill();

  // Tödlicher Rand
  ctx.beginPath();
  ctx.arc(0, 0, CFG.worldRadius + 1500, 0, TAU);
  ctx.arc(0, 0, CFG.worldRadius, 0, TAU, true);
  ctx.fillStyle = '#5a1020cc';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, CFG.worldRadius, 0, TAU);
  if (isShrinking()) {                 // glühender Rand, solange er näher kommt
    const pulse = 0.5 + 0.5 * Math.sin(time * 6);
    ctx.strokeStyle = '#ff5a20';
    for (const [width, alpha] of [[90, 0.1], [50, 0.16], [24, 0.3]]) {
      ctx.globalAlpha = alpha * (0.6 + 0.4 * pulse);
      ctx.lineWidth = width;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = '#ff4060';
  ctx.lineWidth = 8;
  ctx.stroke();
}

function strokeBody(segs, width, color) {
  ctx.beginPath();
  ctx.moveTo(segs[0].x, segs[0].y);
  for (let i = 1; i < segs.length; i++) ctx.lineTo(segs[i].x, segs[i].y);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function drawSnake(s, view) {
  const r = s.radius, m = r * 3;
  if (!s.segs.some(p => p.x > view.l - m && p.x < view.r + m && p.y > view.t - m && p.y < view.b + m)) return;

  // Unsichtbare Gegner siehst du nur ganz nah als schwaches Schimmern, dich selbst durchscheinend
  if (isBuried(s) && s !== player) return;
  const hidden = s.ghost > 0, foe = s !== player;
  if (hidden && foe && dist2(s.head, player.head) > CFG.ghostShimmer ** 2 &&
      !s.segs.some(p => dist2(p, player.head) < CFG.ghostShimmer ** 2)) return;

  if (hidden) {
    drawGhost(s, foe);
    return;
  }

  const goated = isGoated(s);
  // Kurz vor Ende blinkt das Gold als Warnung
  const gold = goated && (s.goat > 2 || Math.floor(s.goat * 8) % 2 === 0);
  // Gegner-Aura: rot = kann dich fressen, grün = du kannst ihn fressen
  const edible = goated && s !== player && beats(player, s);
  const aura = s === player ? '#ffb30040' : edible ? '#3dff7a66' : '#ff203066';
  const color = gold ? '#ffc928' : s.color;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.globalAlpha = !goated && s.shield > 0 ? 0.55 + Math.sin(time * 18) * 0.25 : 1;

  if (goated) strokeBody(s.segs, r * 3.1 + Math.sin(time * 10) * 5, aura);
  if (!goated && s.zap <= 0 && s.isBoosting) strokeBody(s.segs, r * 2.7, s.color + '40');
  if (s.heal > 0) FX.drawLeaves(ctx, s);
  // Schatten auf dem Boden
  ctx.save();
  ctx.translate(r * 0.22, r * 0.3);
  strokeBody(s.segs.slice(0, Math.max(2, s.segs.length - 4)), r * 1.9, '#0006');
  ctx.restore();
  const black = s.look === 'dig';
  if (black) {
    const tail = s.segs[s.segs.length - 1], before = s.segs[s.segs.length - 2];
    BlackWorm.body(ctx, s.segs, r, view, { gold, dirt: isBuried(s) ? 1 : clamp(1 - (time - s.emerged) / 7, 0, 1) });
    // Kriecht er noch aus dem Loch, verschwindet sein Ende im Dunkeln
    if (!isBuried(s) && time - s.emerged < 8 && dist2(tail, before) < 1) BlackWorm.shade(ctx, tail.x, tail.y, r * 1.5);
  } else {
    Worms.body(ctx, s.segs, r, view, s.look, gold);
  }

  if (s.heal > 0) FX.drawHealing(ctx, s, goated);
  if (s.iron > 0) drawIronShield(s);
  if (s.zap > 0) FX.drawBolts(ctx, s);

  // Kopf
  ctx.save();
  ctx.translate(s.head.x, s.head.y);
  ctx.rotate(s.angle);
  if (goated) Worms.goat(ctx, r);
  if (s.maul > 0) {
    drawMaul(s, r, color);
  } else if (black && !ironVisible(s)) {
    BlackWorm.head(ctx, r, s.angle, { gold, goated, seed: s.name.length });
  } else if (ironVisible(s)) {
    ctx.save();
    ctx.rotate(-s.angle);               // Licht kommt immer von oben links
    ctx.drawImage(FX.HELMET, -r * 1.6, -r * 1.6, r * 3.2, r * 3.2);
    ctx.restore();
    Worms.eyes(ctx, r, s.look, goated);
  } else {
    Worms.head(ctx, r, s.angle, s.look, { gold, seed: s.name.length, color });
  }
  ctx.restore();

  ctx.fillStyle = !goated ? (EVENTS[mode].sumo && s === player ? '#ffe04a' : '#fff') : s === player ? '#ffd84a' : edible ? '#6dffa0' : '#ff6b75';
  ctx.font = `bold ${13 + r * 0.25}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center';
  const label = (goated ? '🐐 ' : '') + ELEMENTS[s.element].icon + ' ' + s.name;
  const labelY = s.head.y - r * 1.4 - (maulEnding(s) ? r * 2.2 : s.maul > 0 ? r * 2 : goated ? r * 1.2 : 0) - 10;
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#000a';           // auch auf hellen Würmern lesbar
  ctx.strokeText(label, s.head.x, labelY);
  ctx.fillText(label, s.head.x, labelY);
  ctx.globalAlpha = 1;
}

// Unsichtbar wie hinter Glas: Der Hintergrund wird im Umriss des Wurms versetzt und vergrößert gezeigt
function drawGhost(s, foe) {
  const segs = s.segs, r = s.radius, m = ctx.getTransform();
  let l = Infinity, t = Infinity, right = -Infinity, b = -Infinity;
  ctx.save();
  ctx.beginPath();
  for (const p of segs) {
    ctx.moveTo(p.x + r, p.y);
    ctx.arc(p.x, p.y, r, 0, TAU);
    l = Math.min(l, p.x - r);
    right = Math.max(right, p.x + r);
    t = Math.min(t, p.y - r);
    b = Math.max(b, p.y + r);
  }
  ctx.clip();
  const x0 = Math.max(0, Math.floor(l * m.a + m.e)), x1 = Math.min(canvas.width, Math.ceil(right * m.a + m.e));
  const y0 = Math.max(0, Math.floor(t * m.d + m.f)), y1 = Math.min(canvas.height, Math.ceil(b * m.d + m.f));
  if (x1 - x0 > 1 && y1 - y0 > 1) {
    const w = x1 - x0, h = y1 - y0, k = r * 0.45 * m.a;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(canvas, x0, y0, w, h, x0 - k + Math.sin(time * 3.1) * k * 0.6, y0 - k + Math.cos(time * 2.3) * k * 0.6, w + k * 2, h + k * 2);
  }
  ctx.restore();

  // Schwacher Glanz an der Oberfläche. Du selbst siehst dich deutlicher, kurz vor dem Ende flackert es.
  const flicker = s.ghost < 1 && Math.floor(s.ghost * 10) % 2 ? 3 : 1, lit = (foe ? 0.035 : 0.15) * flicker;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.globalAlpha = lit;
  strokeBody(segs, r * 2, '#cfe4ff');
  ctx.globalAlpha = lit * 1.3;
  ctx.save();
  ctx.translate(-r * 0.3, -r * 0.4);
  strokeBody(segs, r * 0.35, '#ffffff');
  ctx.restore();
  if (!foe) {
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = '#eaf4ff';
    for (const side of [-1, 1]) {
      const a = s.angle + side * 0.9;
      ctx.beginPath();
      ctx.arc(s.head.x + Math.cos(a) * r * 0.65, s.head.y + Math.sin(a) * r * 0.65, r * 0.2, 0, TAU);
      ctx.fill();
    }
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('👻 ' + s.name, s.head.x, s.head.y - r - 12);
  }
  ctx.globalAlpha = 1;
}

// Öffnet und schließt das Supermaul, schnappt bei jedem Biss zu. Das Bild selbst kommt aus maul.js.
const maulEnding = s => s.maul > 0 && s.maul < CFG.maulWarn;
function drawMaul(s, r, color) {
  const R = mouthSize(s), since = time - s.lastBite;
  const snap = since >= 0 && since < 0.17 ? Math.abs(since / 0.17 * 2 - 1) : 1;
  const open = (0.74 + 0.08 * Math.sin(time * 5)) * Math.max(0.08, snap) * Math.min(1, s.maul * 1.6 + 0.15);
  ctx.save();
  ctx.translate(r, 0);
  if (maulEnding(s)) ctx.translate(rand(-1, 1) * r * 0.07, rand(-1, 1) * r * 0.07);   // zittert kurz vor dem Ende
  Maul.draw(ctx, R, color, open, maulEnding(s) ? s.maul / CFG.maulWarn : 0);

  // Vorwarnung: Ein Ring läuft ab, das rote Blinken macht Maul.draw
  if (maulEnding(s)) {
    const left = s.maul / CFG.maulWarn;
    ctx.lineCap = 'butt';
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#0009';
    ctx.beginPath();
    ctx.arc(0, 0, R * 1.25, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = left > 0.5 ? '#ffc42e' : '#ff3048';
    ctx.beginPath();
    ctx.arc(0, 0, R * 1.25, 0, TAU * left);
    ctx.stroke();
  }
  ctx.restore();
}

// Panzer aus überlappenden Stahlplatten, der dem ganzen Körper folgt. Blinkt in der letzten Sekunde.
const ironVisible = s => s.iron > 0 && !(s.iron < 1 && Math.floor(s.iron * 10) % 2);
function drawIronShield(s) {
  if (!ironVisible(s)) return;
  const segs = s.segs, n = segs.length, w = s.radius * 1.5, len = s.spacing * 4.2;
  strokeBody(segs, w * 2 + 5, '#0008');
  const glint = (time * 26) % (n + 16);
  for (let i = n - 1; i > 0; i -= 2) {
    const a = segs[i], front = segs[i - 1], ang = headingTo(a, front);
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(ang);
    // Licht kommt von oben: je nach Laufrichtung wird die Platte gespiegelt
    if (Math.cos(ang) < 0) ctx.scale(1, -1);
    ctx.drawImage(FX.PLATE, -len / 2, -w, len, w * 2);
    const shine = 1 - Math.abs(i - glint) / 4;
    if (shine > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = shine * 0.6;
      ctx.drawImage(FX.PLATE, -len / 2, -w, len, w * 2);
    }
    ctx.restore();
  }
}

// Ziegenhörner und Bart, Blickrichtung ist +x
// Einschlagfläche am Boden, wird bis zum Aufprall immer voller
function drawZone(v) {
  if (v.left > CFG.warnTime || v.left < -CFG.zoneLinger) return;
  const p = clamp(1 - v.left / CFG.warnTime, 0, 1);
  ctx.beginPath();
  ctx.arc(v.x, v.y, v.radius, 0, TAU);
  ctx.fillStyle = v.landed ? '#ff203026' : '#ff20302e';
  ctx.fill();
  ctx.lineWidth = v.landed ? 3 : 4;
  ctx.strokeStyle = v.landed ? '#ff6070' : Math.floor(v.left * 12) % 2 ? '#ff4050' : '#ffd0d4';
  ctx.stroke();
  if (!v.landed) {
    ctx.beginPath();
    ctx.arc(v.x, v.y, v.radius * p, 0, TAU);
    ctx.fillStyle = '#ff203040';
    ctx.fill();
  }
}

// Weicher Schatten, der dunkler und schärfer wird, je näher das Geschoss dem Boden kommt
function drawFallShadow(x, y, height, size) {
  const near = clamp(1 - height / 700, 0.1, 1), r = size * (1.7 - near * 0.8);
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(0,0,0,${0.6 * near})`);
  g.addColorStop(near * 0.7, `rgba(0,0,0,${0.4 * near})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.7, 0, 0, TAU);
  ctx.fill();
}

function drawDirt(v) {
  if (v.left > v.flight) return;
  // Freier Fall: wird bis zum Aufprall immer schneller
  const t = 1 - clamp(v.left / v.flight, 0, 1), height = (1 - t * t) * 750, size = v.radius * 0.95;
  drawFallShadow(v.x, v.y, height, size);
  for (const [dx, dy, k, turn] of [[-0.75, -0.9, 0.4, 2], [0.8, -0.6, 0.45, 4], [0, 0, 1, 0]]) {
    const pic = Farmer3D.prop('dirt', time * 3 + v.x + turn), s = size * k;
    const x = v.x + dx * size, y = v.y - height + dy * size;
    if (pic) ctx.drawImage(pic, x - s, y - s, s * 2, s * 2);
    else {
      ctx.fillStyle = '#7a4d28';
      ctx.beginPath();
      ctx.arc(x, y, s * 0.6, 0, TAU);
      ctx.fill();
    }
  }
}

function drawVeggie(v) {
  if (v.landed) return;
  if (v.kind === 'dirt') return drawDirt(v);
  // Wurfparabel: aus der Hand des Bauern hoch und mit Schwerkraft wieder herunter
  const p = 1 - v.left / v.flight, height = (v.fromH || 0) * (1 - p) + 4 * p * (1 - p) * 210;
  const x = v.fromX + (v.x - v.fromX) * p, y = v.fromY + (v.y - v.fromY) * p;
  drawFallShadow(x, y, height, 34);
  const pic = Farmer3D.prop(v.kind, time * 9 + v.x);
  if (pic) {
    const s = 58 * (1 + height / 1400);
    ctx.drawImage(pic, x - s, y - height - s, s * 2, s * 2);
    return;
  }
  ctx.save();
  ctx.translate(x, y - height);
  ctx.rotate(time * 9);
  ctx.scale(2, 2);
  ctx.fillStyle = VEGGIES[v.kind].color;
  ctx.strokeStyle = '#0008';
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (v.kind === 'potato') {
    ctx.ellipse(0, 0, 19, 13, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7d5a2e';
    for (const [a, b] of [[-8, -3], [4, 4], [9, -4]]) ctx.fillRect(a, b, 3, 3);
  } else if (v.kind === 'apple') {
    ctx.arc(0, 0, 14, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6b4020';
    ctx.fillRect(-1.5, -21, 3, 9);
    ctx.fillStyle = '#4bc95a';
    ctx.beginPath();
    ctx.ellipse(7, -17, 7, 3.5, -0.4, 0, TAU);
    ctx.fill();
  } else {
    ctx.moveTo(24, 0);
    ctx.lineTo(-12, -9);
    ctx.lineTo(-12, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4bc95a';
    for (const a of [-0.5, 0, 0.5]) {
      ctx.beginPath();
      ctx.ellipse(-19, a * 16, 9, 3, -a, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

// Flache Version, falls der Browser kein WebGL kann
function drawFarmerFlat(f, k) {
  const step = Math.sin(time * 5), box = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  const oval = (c, x, y, rx, ry) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); };
  if (f.hurt) ctx.globalAlpha = Math.floor(f.hurt * 24) % 2 ? 0.4 : 1;
  ctx.save();
  ctx.scale(f.face * k, k);
  ctx.translate(0, -Math.abs(step) * 4);
  // Beine und Stiefel
  box('#2c4f94', -17, -36, 14, 28 + step * 4);
  box('#2c4f94', 3, -36, 14, 28 - step * 4);
  box('#4a2d18', -19, -10 + step * 4, 20, 11);
  box('#4a2d18', 2, -10 - step * 4, 20, 11);
  // Hinterer Arm, Hemd, Latzhose
  box('#a82c2c', -29, -76, 11, 32);
  oval('#e9b88c', -23, -42, 7, 7);
  box('#c73838', -21, -80, 42, 34);
  box('#3563b8', -15, -68, 30, 36);
  box('#3563b8', -14, -80, 6, 14);
  box('#3563b8', 8, -80, 6, 14);
  oval('#ffd84a', -11, -66, 2.5, 2.5);
  oval('#ffd84a', 11, -66, 2.5, 2.5);
  // Wurfarm
  ctx.save();
  ctx.translate(21, -74);
  ctx.rotate(f.arm ? -2.6 + (0.35 - f.arm) * 5 : step * 0.3);
  box('#c73838', -5, 0, 11, 26);
  oval('#e9b88c', 0, 30, 7, 7);
  ctx.restore();
  // Kopf mit Bart und Strohhut
  oval('#f0c49a', 0, -96, 18, 19);
  oval('#b5642c', 3, -85, 15, 11);
  oval('#7a2020', 7, -88, 6, 2.5);
  oval('#e8a07a', 14, -97, 6, 5);
  oval('#111', 6, -102, 2.5, 3);
  ctx.strokeStyle = '#5a3010';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -109);
  ctx.lineTo(11, -105);
  ctx.stroke();
  oval('#e3b94f', 0, -111, 34, 7);
  oval('#f0cb66', 0, -118, 18, 13);
  box('#a82c2c', -18, -116, 36, 5);
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawFarmer(view) {
  const f = farmer, k = CFG.farmerScale, wide = 110 * k;
  if (f.x < view.l - wide || f.x > view.r + wide || f.y < view.t - 40 || f.y > view.b + 160 * k) return;
  ctx.save();
  ctx.translate(f.x, f.y);
  // Weicher Schatten, die Sonne steht links oben
  ctx.save();
  ctx.translate(9 * k, 1 * k);
  ctx.scale(1, 0.42);
  const dark = ctx.createRadialGradient(0, 0, 6 * k, 0, 0, 42 * k);
  dark.addColorStop(0, '#000c');
  dark.addColorStop(0.45, '#0008');
  dark.addColorStop(1, '#0000');
  ctx.fillStyle = dark;
  ctx.fillRect(-42 * k, -42 * k, 84 * k, 84 * k);
  ctx.restore();

  const model = Farmer3D.render({
    yaw: f.yaw,
    walk: f.moving ? time * 6 : null,
    throwing: f.arm ? 1 - f.arm / THROW_TIME : null,
    held: f.held ? f.held.kind : null,
    flash: f.hurt ? 0.55 * f.hurt / 0.25 : 0,
  });
  if (model) ctx.drawImage(model, -Farmer3D.SPAN / 2 * k, -Farmer3D.footY * k, Farmer3D.SPAN * k, Farmer3D.SPAN * k);
  else drawFarmerFlat(f, k);

  // Lebensbalken
  const top = -138 * k;
  ctx.fillStyle = '#000b';
  ctx.fillRect(-92, top - 3, 184, 20);
  ctx.fillStyle = '#ff4050';
  ctx.fillRect(-89, top, 178 * clamp(f.lives / f.maxLives, 0, 1), 14);
  ctx.restore();
}
// Pfeil am Bildschirmrand, wenn der Bauer außerhalb des Bildes ist
function drawFarmerArrow(view) {
  if (farmer.x > view.l && farmer.x < view.r && farmer.y > view.t && farmer.y < view.b + 120 * CFG.farmerScale) return;
  const a = headingTo(camera, farmer), w = innerWidth / 2 - 50, h = innerHeight / 2 - 50;
  const k = Math.min(w / Math.abs(Math.cos(a) || 1e-6), h / Math.abs(Math.sin(a) || 1e-6));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.translate(innerWidth / 2 + Math.cos(a) * k, innerHeight / 2 + Math.sin(a) * k);
  ctx.font = '30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff4050';
  ctx.fillText('👨‍🌾', 0, 10);
  ctx.rotate(a);
  ctx.beginPath();
  ctx.moveTo(42, 0);
  ctx.lineTo(24, -11);
  ctx.lineTo(24, 11);
  ctx.fill();
}

/* ---------- Unter der Erde ---------- */
function drawUnderground(view, depth) {
  const r = player.radius, h = player.head;
  ctx.globalAlpha = depth;
  BlackWorm.soil(ctx, view);
  // Fels am Rand der Welt
  ctx.beginPath();
  ctx.arc(0, 0, CFG.worldRadius + 1500, 0, TAU);
  ctx.arc(0, 0, CFG.worldRadius, 0, TAU, true);
  ctx.fillStyle = '#16120f';
  ctx.fill();

  BlackWorm.tunnel(ctx, [...player.tunnel, h], r, view);

  // Kurz vor dem Ausbruch: Umkreis und Risse
  if (player.dig < CFG.digWarn) drawDigZone(player);
  ctx.globalAlpha = depth;
  if (depth === 1) drawSnake(player, view);

  ctx.globalAlpha = depth;
  BlackWorm.digging(ctx, h, r, player.angle);

  // Nur rund um den Wurm ist es hell
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cx = innerWidth / 2, cy = innerHeight / 2, g = ctx.createRadialGradient(cx, cy, 90, cx, cy, Math.max(360, innerHeight * 0.62));
  g.addColorStop(0, 'rgba(12,6,2,0)');
  g.addColorStop(0.55, 'rgba(12,6,2,0.5)');
  g.addColorStop(1, 'rgba(12,6,2,0.95)');
  ctx.globalAlpha = depth;
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, innerWidth, innerHeight);
  ctx.globalAlpha = 1;
}

// Bebender Boden mit Warnkreis, bis der Wurm herausbricht
function drawDigZone(s) {
  const p = clamp(1 - s.dig / CFG.digWarn, 0, 1), R = digRadius(s), shake = 3 * p;
  const x = s.head.x + rand(-shake, shake), y = s.head.y + rand(-shake, shake);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ff203022';
  ctx.beginPath();
  ctx.arc(x, y, R, 0, TAU);
  ctx.fill();
  BlackWorm.quake(ctx, x, y, R, p, s.tunnel.length ? s.tunnel[0].x : 0);
  ctx.beginPath();
  ctx.arc(x, y, R, 0, TAU);
  ctx.lineWidth = 4;
  ctx.strokeStyle = Math.floor(s.dig * 12) % 2 ? '#ff4050' : '#ffd0d4';
  ctx.stroke();
}

// Von oben sieht man über einem grabenden Gegner nur eine kleine wandernde Erdspur
function drawMound(s) {
  if (s.dig < CFG.digWarn) return drawDigZone(s);
  BlackWorm.trail(ctx, s.tunnel.slice(-7), s.radius);
}

// Der Körper wird Stück für Stück ins Loch gezogen
function drawDive(d, view) {
  const r = d.snake.radius, rest = d.segs.slice(0, Math.ceil(d.segs.length * d.left / 0.7));
  Worms.body(ctx, rest, r, view, d.snake.look);
  BlackWorm.shade(ctx, d.segs[0].x, d.segs[0].y, r * 1.55);
}

// Sprung: Der Körper wird in den Eingang gezogen, ein kurzer Lichtstreif zeigt den Weg
function drawJump(j, view) {
  const t = j.left / CFG.warpTime, rest = j.segs.slice(0, Math.ceil(j.segs.length * t));
  Worms.body(ctx, rest, j.r, view, j.element);
  if (t > 0.5) FX.drawWarpTrail(ctx, j.from, j.to, j.r, t * 2 - 1);
}

// Zielring: hier landest du, wenn du jetzt klickst
function drawWarpAim() {
  if (state !== 'play' || player.element !== 'warp' || !canUse(player)) return;
  const p = warpTarget(player, player.target), r = player.radius;
  ctx.strokeStyle = '#c79bff';
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.55 + 0.2 * Math.sin(time * 6);
  ctx.setLineDash([r * 0.7, r * 0.5]);
  ctx.lineDashOffset = -time * 30;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 1.4, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

function drawSurface(view) {
  drawBackground(view);

  for (const f of foods) {
    if (f.x < view.l - 30 || f.x > view.r + 30 || f.y < view.t - 30 || f.y > view.b + 30) continue;
    const s = f.size * (4.4 + Math.sin(time * 4 + f.phase) * 0.6);
    ctx.drawImage(glow[f.color], f.x - s / 2, f.y - s / 2, s, s);
  }

  FX.drawGround(ctx);
  veggies.forEach(drawZone);
  for (const w of waves) FX.drawWave(ctx, w);
  for (const s of snakes) if (isBuried(s) && s !== player) drawMound(s);
  for (const d of dives) drawDive(d, view);
  for (const p of portals) FX.drawPortal(ctx, p);
  for (const j of jumps) drawJump(j, view);
  drawWarpAim();

  // Kleine zuerst, der Spieler liegt immer oben
  [...snakes].sort((a, b) => (a === player) - (b === player) || a.mass - b.mass).forEach(s => { if (!isBuried(s)) drawSnake(s, view); });

  for (const f of falls) if (f.drop <= 0) Sumo.drawFall(ctx, f, view);      // rutscht gerade über die Kante

  for (const p of particles) {
    ctx.globalAlpha = Math.min(1, p.life * 2);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size / 2, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (farmer) drawFarmer(view);
  for (const b of fireballs) FX.drawFireball(ctx, b);
  veggies.forEach(drawVeggie);
  FX.drawAir(ctx);
  if (farmer && state !== 'menu') drawFarmerArrow(view);
}

function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#10172a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const z = camera.zoom, w = innerWidth / z / 2, h = innerHeight / z / 2;
  const cx = camera.x + rand(-1, 1) * camera.shake, cy = camera.y + rand(-1, 1) * camera.shake;
  const view = { l: cx - w, r: cx + w, t: cy - h, b: cy + h };
  ctx.setTransform(z * dpr, 0, 0, z * dpr, canvas.width / 2 - cx * z * dpr, canvas.height / 2 - cy * z * dpr);

  // Ist der Spieler unter der Erde, verdeckt das Erdreich alles darüber
  const under = isBuried(player) && player.alive && state !== 'menu';
  const depth = under ? clamp((CFG.digTime - player.dig) / 0.35, 0, 1) : 0;
  const world = ctx.getTransform();
  if (depth < 1) drawSurface(view);
  if (under) {
    ctx.setTransform(world);
    drawUnderground(view, depth);
  }

  if (state === 'play' && isGoated(player)) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = ctx.createRadialGradient(innerWidth / 2, innerHeight / 2, Math.min(innerWidth, innerHeight) * 0.4,
      innerWidth / 2, innerHeight / 2, Math.hypot(innerWidth, innerHeight) / 2);
    g.addColorStop(0, '#ffb30000');
    g.addColorStop(1, '#ffb30066');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, innerWidth, innerHeight);
  }
}

/* ================== HUD ================== */
// Eine Kachel pro Fähigkeit, sobald der Spieler mehr als eine hat
let slotsShown = '';
function updateSlots() {
  const all = player.abilities, box = $('slots');
  if (slotsShown !== all.join()) {
    slotsShown = all.join();
    box.replaceChildren(...all.map(e => {
      const slot = document.createElement('div');
      slot.className = 'slot';
      slot.style.setProperty('--el', ELEMENTS[e].ui || ELEMENTS[e].color);
      slot.textContent = ELEMENTS[e].icon;
      slot.addEventListener('pointerdown', ev => { ev.preventDefault(); selectAbility(e); });
      return slot;
    }));
  }
  box.classList.toggle('hidden', all.length < 2);
  all.forEach((e, i) => {
    box.children[i].classList.toggle('chosen', e === player.element);
    box.children[i].style.setProperty('--cool', (player.cools[e] || 0) / (player.coolMaxes[e] || 1));
  });
}

let killsShown = 0;
function updateHud() {
  updateSlots();
  $('round').textContent = round;
  $('left').textContent = `${snakes.length} / ${CFG.worms}`;
  const el = ELEMENTS[player.element], ready = canUse(player), active = activeElement(player);
  const status = active === player.element ? 'aktiv!' : player.cool > 0 ? player.cool.toFixed(1) + ' s'
    : ready || !active ? 'bereit!' : `wartet auf ${ELEMENTS[active].icon}`;
  $('ability').classList.toggle('ready', ready);
  $('ability').style.setProperty('--el', el.ui || el.color);
  $('abilityIcon').textContent = $('abilityBtn').textContent = el.icon;
  $('abilityName').textContent = `${el.name} ×${powerOf(player).toFixed(1)}: ${status}`;
  const ending = maulEnding(player);
  const breaking = isBuried(player) && player.dig < CFG.digWarn;
  $('ability').classList.toggle('ending', ending || breaking);
  if (isBuried(player)) $('abilityName').textContent = `${breaking ? '⚠️ Ausbruch in' : 'Klick: raus ·'} ${player.dig.toFixed(1)} s`;
  if (active === 'heal' && player.element === 'heal') $('abilityName').textContent = `Du wächst noch ${player.heal.toFixed(1)} s`;
  if (ending) $('abilityName').textContent = `⚠️ Maul zu in ${player.maul.toFixed(1)} s!`;
  $('abilityFill').style.transform = `scaleX(${1 - player.cool / player.coolMax})`;
  $('abilityBtn').style.opacity = ready || canSurface(player) ? 1 : 0.4;
  $('score').textContent = Math.floor(player.mass);
  $('eaten').textContent = Math.floor(player.eaten);
  if (killsShown !== player.kills) {
    const more = player.kills > killsShown;
    killsShown = player.kills;
    $('kills').textContent = killsShown;
    $('killBox').classList.remove('pop');
    if (more) {
      void $('killBox').offsetWidth;            // Animation neu starten
      $('killBox').classList.add('pop');
    }
  }

  const secs = Math.ceil(farmerTimer);
  $('farmer').classList.toggle('active', !!farmer);
  $('farmer').textContent = farmer ? `👨‍🌾 Der Bauer jagt! ❤️ ${Math.ceil(farmer.lives)} · noch ${secs} s`
    : `👨‍🌾 Bauer in ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;

  const z = EVENTS[mode].shrink;
  if (z) {
    const wait = Math.ceil(z.after - roundTime);
    $('zone').classList.toggle('active', wait <= 10 && isRunning() && roundTime < z.after + z.time);
    $('zone').textContent = wait > 0 ? `🗺️ Map schrumpft in ${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, '0')}`
      : isShrinking() ? `⚠️ Map schrumpft! Noch ${Math.ceil(z.after + z.time - roundTime)} s` : '🗺️ Map ist jetzt klein';
  }

  const goated = isGoated(player);
  $('goat').classList.toggle('active', goated);
  $('goatLabel').textContent = goated
    ? `🐐 GOATED! ${player.goat.toFixed(1)} s`
    : `🐐 GOATED in ${Math.ceil(CFG.goatEvery - cycle)} s`;
  $('goatFill').style.transform = `scaleX(${goated ? player.goat / player.goatMax : cycle / CFG.goatEvery})`;
}

function updateBoard() {
  const { sumo } = EVENTS[mode];       // dort wächst man nur durch Siege, also zählen die Kills
  const sorted = [...snakes].sort((a, b) => sumo ? b.kills - a.kills : b.mass - a.mass);
  const rows = sorted.slice(0, 10).map((s, i) => [i + 1, s]);
  const rank = sorted.indexOf(player);
  if (rank >= 10) rows.push([rank + 1, player]);
  $('boardList').replaceChildren(...rows.map(([n, s]) => {
    const li = document.createElement('li');
    if (s === player) li.className = 'me';
    for (const text of [n + '.', ELEMENTS[s.element].icon + ' ' + s.name, sumo ? `💀 ${s.kills}` : Math.floor(s.mass)]) {
      const span = document.createElement('span');
      span.textContent = text;
      li.append(span);
    }
    return li;
  }));

  const c = 70, k = 66 / EVENTS[mode].worldRadius;      // zeigt immer die ganze Map, auch wenn sie schrumpft
  mapCtx.clearRect(0, 0, 140, 140);
  mapCtx.fillStyle = '#0008';
  mapCtx.strokeStyle = '#ff406099';
  mapCtx.lineWidth = 2;
  mapCtx.beginPath();
  mapCtx.arc(c, c, 67, 0, TAU);
  mapCtx.fill();
  if (sumo) {
    mapCtx.save();
    mapCtx.translate(c, c);
    mapCtx.globalAlpha = 0.75;
    Sumo.ball(mapCtx, 66);
    mapCtx.restore();
    mapCtx.beginPath();
    mapCtx.arc(c, c, 67, 0, TAU);
  }
  if (CFG.worldRadius < EVENTS[mode].worldRadius) {     // verlorenes Gebiet rot
    mapCtx.arc(c, c, CFG.worldRadius * k, 0, TAU, true);
    mapCtx.fillStyle = '#a0182c90';
    mapCtx.fill();
    mapCtx.beginPath();
    mapCtx.arc(c, c, CFG.worldRadius * k, 0, TAU);
  }
  mapCtx.stroke();
  for (const s of snakes) {
    const me = s === player;
    if ((isHidden(s) || isBuried(player)) && !me) continue;    // unter der Erde siehst du niemanden
    mapCtx.fillStyle = me ? '#3dff7a' : ELEMENTS[s.look].ui || s.color;
    mapCtx.beginPath();
    mapCtx.arc(c + s.head.x * k, c + s.head.y * k, me ? 5 : 1.5 + s.radius * 0.06, 0, TAU);
    mapCtx.fill();
    if (me || isGoated(s)) {
      mapCtx.strokeStyle = me ? '#fff' : '#ff2030';
      mapCtx.stroke();
    }
  }
  if (farmer && !isBuried(player)) {
    mapCtx.font = '20px sans-serif';
    mapCtx.textAlign = 'center';
    mapCtx.fillStyle = '#fff';
    mapCtx.fillText('👨‍🌾', c + farmer.x * k, c + farmer.y * k + 7);
  }
}

/* ================== Ablauf ================== */
let playerName = 'Du', mode = 'classic';

// Jedes Event hat eigene Rekorde
const recordKey = (what, id = mode) => id === 'classic' ? `goated-${what}` : `goated-${id}-${what}`;

function selectEvent(id) {
  mode = EVENTS[id] ? id : 'classic';
  const { worms, worldRadius, food, farmer: hasFarmer, goat } = EVENTS[mode];
  Object.assign(CFG, { worms, worldRadius, food });
  farmer = null;
  farmerTimer = hasFarmer ? CFG.farmerFirst : Infinity;
  round = 1;
  store.set('goated-event', mode);
  $('farmer').classList.toggle('hidden', !hasFarmer);
  $('zone').classList.toggle('hidden', !EVENTS[mode].shrink);
  for (const id of ['goatLabel', 'goatBar']) $(id).classList.toggle('hidden', !goat);
  for (const card of $('events').children) card.setAttribute('aria-pressed', card.dataset.event === mode);
  buildWorld();                        // Hintergrund der Lobby
}

let reward = null;                     // neue Fähigkeit für den letzten Sieg
function buildWorld() {
  const winner = player && round > 1 ? player : null;           // ab Runde 2 hat der Spieler gerade gewonnen
  const keep = winner && EVENTS[mode].keepOnWin ? winner : null;
  const { winGrowth = 0, winAbility } = EVENTS[mode], bigger = 1 + winGrowth;
  reward = null;
  roundTime = 0;
  CFG.worldRadius = EVENTS[mode].worldRadius;        // jede Runde beginnt wieder mit der vollen Map
  CFG.food = EVENTS[mode].food;
  snakes = [];
  foods = [];
  particles = [];
  veggies = [];
  fireballs = [];
  waves = [];
  dives = [];
  portals = [];
  jumps = [];
  falls = [];
  camera.glideX = camera.glideY = 0;
  FX.clear();
  let pos = randomPoint(CFG.worldRadius * 0.7);
  while (farmer && dist2(pos, farmer) < 900 ** 2) pos = randomPoint(CFG.worldRadius * 0.7);
  const { sumo, element, size, winSize = 0 } = EVENTS[mode];
  if (sumo) {
    ringTurn = rand(0, TAU);
    pos = ringPlace(0);
  }
  player = new Snake(playerName, keep ? keep.element : element || pick(Object.keys(ELEMENTS)), pos, keep ? keep.mass * bigger : size ? size + (round - 1) * winSize : CFG.startMass, pos.angle);
  if (winner) player.kills = winner.kills;
  if (keep) {
    player.abilities = keep.abilities;
    player.skin = keep.skin;
    player.eaten = keep.eaten;
    player.limit = keep.limit * bigger;           // ein abgetrennter Körper bleibt so kurz, wie er war
    player.segs.length = Math.min(player.segs.length, player.segCount);
    if (winAbility) reward = giveAbility(player);
  }
  snakes.push(player);
  while (snakes.length < CFG.worms) spawnBot();
  eatFood(0);
  camera.x = player.head.x;
  camera.y = player.head.y;
}

// Bauer und GOATED-Uhr laufen über die Runden hinweg weiter
function startRound() {
  buildWorld();
  if (farmer) {
    // Ist er gerade da, wird er für die neue Runde nachträglich stärker
    farmer.lives += farmerLives() - farmer.maxLives;
    farmer.maxLives = farmerLives();
    farmer.held = null;
  }
  input.x = Math.cos(player.angle);
  input.y = Math.sin(player.angle);
  state = 'play';
  const el = ELEMENTS[player.element];
  const { winGrowth } = EVENTS[mode], lines = [`Runde ${round} · ${el.icon} ${el.name}`];
  if (round > 1 && winGrowth) lines.push(`Du bist ${Math.round(winGrowth * 100)} % größer!`);
  if (reward) lines.push(`Neu: ${reward.icon} ${reward.name} (${TOUCH ? 'antippen' : 'Mausrad'})`);
  if (EVENTS[mode].sumo) lines.push(round > 1 ? `Du bist jetzt ${player.mass} groß!` : 'Puste alle in die Schlucht!');
  else if (enemyBonus()) lines.push(`Gegner +${Math.round(enemyBonus() * 100)} % größer`);
  $('roundBanner').classList.toggle('long', lines.length > 2);     // sonst verdeckt der Text den Wurm
  showBanner('roundBanner', lines.join('\n'));
  updateBoard();
  if (unfocused || lockLost) setPause(true);
  lockLost = false;
}

function startGame() {
  initAudio();
  const name = $('name').value.trim();
  store.set('goated-name', name);
  playerName = name || 'Du';
  cycle = 0;
  selectEvent(mode);                   // setzt Runde, Karte und Bauer zurück
  unfocused = false;
  input.mouseBoost = input.btnBoost = false;
  input.keys.clear();
  $('menu').classList.add('hidden');
  $('hud').classList.remove('hidden');
  document.activeElement.blur();
  startRound();
  lockMouse();
}

// Speichert die höchste Runde und die größte Größe, meldet neue Rekorde
function saveRecords() {
  let isNew = false;
  for (const [key, value] of [[recordKey('round'), round], [recordKey('best'), Math.floor(player.mass)]]) {
    if (value > (Number(store.get(key)) || 0)) {
      store.set(key, value);
      isNew = true;
    }
  }
  return isNew;
}

function showGameOver() {
  const isNew = saveRecords();
  $('result').textContent = `${deathText}\n${EVENTS[mode].icon} ${EVENTS[mode].name} · Runde ${round} · Platz ${place} von ${CFG.worms}\nGröße: ${Math.floor(player.mass)} · ${EVENTS[mode].sumo ? '' : `Gegessen: ${Math.floor(player.eaten)} · `}Kills: ${player.kills}` +
    (isNew ? '\n🏆 Neuer Rekord!' : '');
  $('result').classList.remove('hidden');
  $('play').textContent = 'Nochmal spielen';
  openLobby();
}

function openLobby() {
  state = 'menu';
  freeMouse();
  $('hud').classList.add('hidden');
  $('pause').classList.add('hidden');
  $('menu').classList.remove('hidden');
  $('menu').scrollTop = 0;
  showRecords();
  $('play').focus();
}

// Aus der Pause zurück in die Lobby
function leaveGame() {
  saveRecords();
  $('result').classList.add('hidden');
  $('play').textContent = 'Spielen';
  openLobby();
}

function showRecords() {
  for (const card of $('events').children) {
    const id = card.dataset.event, best = Number(store.get(recordKey('best', id))) || 0;
    card.querySelector('.record').textContent = best
      ? `🏆 Runde ${Number(store.get(recordKey('round', id))) || 1} · Größe ${best}` : 'Noch kein Rekord';
  }
}

function buildEventCards() {
  for (const [id, e] of Object.entries(EVENTS)) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'event';
    card.dataset.event = id;
    const add = (cls, text) => {
      const el = document.createElement('span');
      el.className = cls;
      el.textContent = text;
      card.append(el);
    };
    add('icon', e.icon);
    add('title', e.name);
    add('text', e.text);
    add('facts', `👥 ${e.worms} Spieler\n🗺️ ${e.map}\n👨‍🌾 ${e.farmer ? 'Mit Bauer' : 'Ohne Bauer'}\n🐐 ${e.goat ? 'Mit GOATED' : 'Ohne GOATED'}${e.shrink ? '\n⏱️ Schrumpft ab 1:00' : ''}${e.sumo ? '\n💨 Windstoß alle 2 s' : ''}`);
    add('record', '');
    card.addEventListener('click', () => {
      if (id !== mode) {
        $('result').classList.add('hidden');
        $('play').textContent = 'Spielen';
      }
      selectEvent(id);
    });
    $('events').append(card);
  }
}
function setPause(on) {
  if (on && state === 'play') state = 'pause';
  else if (!on && state === 'pause') state = 'play';
  if (state === 'pause') freeMouse();
  else if (state === 'play') lockMouse();
  $('pause').classList.toggle('hidden', state !== 'pause');
  input.keys.clear();
  input.mouseBoost = input.btnBoost = false;
}

/* ================== Eingabe ================== */
/* Während einer Runde ist die Maus im Spiel gefangen (Pointer Lock). Der Browser versteckt dann den echten Zeiger
   und meldet nur noch Bewegungen, deshalb führt das Spiel einen eigenen Zeiger mit. Esc oder P gibt die Maus frei. */
const mouse = { x: innerWidth / 2, y: innerHeight / 2 };
let lockLostAt = -9999, lockLost = false;
const isLocked = () => document.pointerLockElement === canvas;

// Klappt nur nach einem Klick oder Tastendruck. Direkt nach Esc lehnt der Browser kurz ab, deshalb gibt es einen zweiten Versuch.
// Bis dahin geht es ohne Sperre weiter, auch jeder Klick ins Spiel versucht es erneut
function lockMouse(again = true) {
  if (TOUCH || !isRunning() || isLocked() || !canvas.requestPointerLock) return;
  try {
    const wait = canvas.requestPointerLock();
    if (wait) wait.catch(() => { if (again) setTimeout(lockMouse, 1400, false); });
  } catch { /* ohne Sperre weiter */ }
}
function freeMouse() {
  if (isLocked()) document.exitPointerLock();
}
function showCursor() {
  $('cursor').classList.toggle('hidden', !isLocked());
  $('cursor').style.transform = `translate(${mouse.x}px, ${mouse.y}px)`;
}
document.addEventListener('pointerlockchange', () => {
  if (isLocked()) {
    lockLost = false;
    if (!isRunning()) freeMouse();           // inzwischen pausiert oder in der Lobby
  } else {
    lockLostAt = performance.now();
    lockLost = state === 'won';              // dann beginnt die nächste Runde mit einer Pause
    setPause(true);                          // Esc gedrückt (wirkt nur, wenn gerade gespielt wird)
  }
  showCursor();
});

function aim(e) {
  if (isLocked()) {
    if (e.type === 'pointermove') {
      mouse.x = clamp(mouse.x + e.movementX, 0, innerWidth);
      mouse.y = clamp(mouse.y + e.movementY, 0, innerHeight);
      showCursor();
    }
  } else {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  }
  input.x = mouse.x - innerWidth / 2;
  input.y = mouse.y - innerHeight / 2;
}
// Auch über der Lobby merken, wo die Maus ist: dort erscheint nachher der Zeiger
addEventListener('pointermove', e => { if (!isLocked()) { mouse.x = e.clientX; mouse.y = e.clientY; } });
canvas.addEventListener('pointermove', aim);
canvas.addEventListener('pointerdown', e => {
  aim(e);
  if (e.pointerType !== 'mouse') e.preventDefault();   // Tippen soll keinen Mausklick auslösen
});
// Links = Fähigkeit, rechts = Boost
canvas.addEventListener('mousedown', e => {
  aim(e);
  lockMouse();
  if (e.button === 0) playerAbility();
  if (e.button === 2) input.mouseBoost = true;
});
addEventListener('mouseup', e => { if (e.button === 2) input.mouseBoost = false; });

// Mausrad = Fähigkeit wechseln. Kleine Schritte vom Touchpad werden gesammelt.
let wheelSum = 0, wheelAt = 0, swapAt = 0;
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  const now = performance.now(), delta = (e.deltaY || e.deltaX) * (e.deltaMode ? 33 : 1);
  if (now - wheelAt > 250 || delta * wheelSum < 0) wheelSum = 0;
  wheelAt = now;
  wheelSum += delta;
  if (Math.abs(wheelSum) < 30 || now - swapAt < 70) return;
  cycleAbility(Math.sign(wheelSum));
  wheelSum = 0;
  swapAt = now;
}, { passive: false });

function playerAbility() {
  if (state !== 'play') return;
  if (isBuried(player)) return surface(player);      // erneuter Klick beendet den Erdtunnel
  controlPlayer();                   // Zielrichtung auf den neuesten Stand bringen
  useAbility(player, player.target);
}
$('abilityBtn').addEventListener('pointerdown', e => { e.preventDefault(); playerAbility(); });
canvas.addEventListener('contextmenu', e => e.preventDefault());

const boostBtn = $('boostBtn');
boostBtn.addEventListener('pointerdown', e => { e.preventDefault(); input.btnBoost = true; });
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) {
  boostBtn.addEventListener(ev, () => { input.btnBoost = false; });
}

addEventListener('keydown', e => {
  if (e.target === $('name')) {
    if (e.key === 'Enter') startGame();
    return;
  }
  if (e.code === 'KeyM' && !e.repeat) toggleMute();
  // Esc hat gerade schon die Maus freigegeben und pausiert: nicht gleich wieder weiterspielen
  const escaped = e.code === 'Escape' && performance.now() - lockLostAt < 300;
  if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat && !escaped) setPause(state === 'play');
  if (state === 'play') {
    input.keys.add(e.code);
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  }
});
addEventListener('keyup', e => input.keys.delete(e.code));
addEventListener('blur', () => { unfocused = true; setPause(true); });
addEventListener('focus', () => { unfocused = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) setPause(true); });

$('play').addEventListener('click', startGame);
$('resume').addEventListener('click', () => setPause(false));
$('leave').addEventListener('click', leaveGame);

/* ================== Hauptschleife ================== */
const STEP = 1 / 60;
let last = performance.now(), acc = 0, boardTimer = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (isRunning()) {
    FX.measure(dt);
    acc += dt;
    while (acc >= STEP && isRunning()) {
      update(STEP);
      acc -= STEP;
    }
    updateHud();
    boardTimer -= dt;
    if (boardTimer <= 0) {
      boardTimer = 0.25;
      updateBoard();
    }
  }
  draw();
  requestAnimationFrame(frame);
}

$('name').value = store.get('goated-name') || '';
buildEventCards();
selectEvent(store.get('goated-event'));
showRecords();
Worms.prepare();
Farmer3D.prepare();
Maul.prepare(Object.values(ELEMENTS).map(e => e.color));      // auch wer bei offenem Maul die Fähigkeit wechselt
requestAnimationFrame(frame);
