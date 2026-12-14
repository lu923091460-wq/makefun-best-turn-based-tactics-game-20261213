// Emberfall Tactics — a tiny turn-based battle on a grid.
// Five heroes against the Ember Horde across two maps. Units act in speed
// order; terrain matters (forest cover, hills, forts), archers and mages
// strike from range, the cleric heals, and every blow can be answered.
// Mouse to play; Esc cancels a move, M mutes, R restarts the stage.
//
// Screenshot scenes: ?shot=battle|forecast|stage2|victory&seed=<n> builds a
// fixed, seeded moment of real play and holds it.

const W = 1280, H = 720;
const COLS = 11, ROWS = 8, TILE = 64;
const OX = 36, OY = 118;               // board origin
const PANEL_X = OX + COLS * TILE + 24; // right-hand panel

// ---------- seeded random ----------
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const params = new URLSearchParams(location.search);
const seed = params.has('seed') ? (parseInt(params.get('seed'), 10) || 1) : (Math.random() * 1e9) | 0;
const rnd = mulberry32(seed);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ---------- terrain & classes ----------
const TERRAIN = {
  '.': { name: 'Plain',  cost: 1, def: 0, atk: 0, evade: 0,  color: '#7fae5a', dark: '#6d9a4c' },
  'f': { name: 'Forest', cost: 2, def: 2, atk: 0, evade: 15, color: '#4d7d45', dark: '#3f6b39' },
  'h': { name: 'Hill',   cost: 2, def: 1, atk: 1, evade: 5,  color: '#b09a63', dark: '#9a8552' },
  'w': { name: 'River',  cost: 99, def: 0, atk: 0, evade: 0, color: '#4a90b8', dark: '#3c7ba0' },
  'F': { name: 'Fort',   cost: 1, def: 3, atk: 0, evade: 10, color: '#9aa0a8', dark: '#828892', heal: 5 },
};
const CLASSES = {
  knight:  { label: 'Knight',  hp: 32, atk: 11, def: 6, mov: 4, range: [1, 1], spd: 5, weapon: 'sword',  cloak: '#3f6fb5', trim: '#d7e6f5' },
  cavalry: { label: 'Cavalry', hp: 27, atk: 10, def: 4, mov: 6, range: [1, 1], spd: 8, weapon: 'spear',  cloak: '#7a4fa3', trim: '#e6d9f5' },
  archer:  { label: 'Archer',  hp: 21, atk: 10, def: 2, mov: 4, range: [2, 3], spd: 7, weapon: 'bow',    cloak: '#3f7d4f', trim: '#d9ecd9' },
  mage:    { label: 'Mage',    hp: 19, atk: 14, def: 1, mov: 4, range: [1, 2], spd: 6, weapon: 'staff',  cloak: '#b5443c', trim: '#f5d9d7' },
  cleric:  { label: 'Cleric',  hp: 20, atk: 6,  def: 2, mov: 4, range: [1, 2], spd: 6, weapon: 'mace',   cloak: '#e8e2d4', trim: '#f2c14e', heal: 12 },
  bandit:  { label: 'Bandit',  hp: 24, atk: 9,  def: 3, mov: 4, range: [1, 1], spd: 6, weapon: 'axe',    cloak: '#6b4a35', trim: '#c9a87c' },
  wolf:    { label: 'Wolf Rider', hp: 22, atk: 9, def: 2, mov: 6, range: [1, 1], spd: 9, weapon: 'spear', cloak: '#5a5f6e', trim: '#b8bec9' },
  darkarcher: { label: 'Dark Archer', hp: 20, atk: 10, def: 2, mov: 4, range: [2, 3], spd: 7, weapon: 'bow', cloak: '#3c3f52', trim: '#8a90b8' },
  warlock: { label: 'Warlock', hp: 20, atk: 13, def: 1, mov: 4, range: [1, 2], spd: 6, weapon: 'staff',  cloak: '#4a2f5e', trim: '#b48ce0' },
  brute:   { label: 'Brute Chief', hp: 44, atk: 13, def: 5, mov: 3, range: [1, 1], spd: 4, weapon: 'axe', cloak: '#7d2e22', trim: '#f2c14e', boss: true },
  emberlord: { label: 'Ember Lord', hp: 52, atk: 15, def: 6, mov: 4, range: [1, 2], spd: 6, weapon: 'staff', cloak: '#8c1f28', trim: '#ffb37a', boss: true },
};

const STAGES = [
  {
    name: 'Stage 1 — The River Ford',
    intro: 'Bandits hold the ford. Drive them off!',
    map: [
      '...........',
      '.ff...ww...',
      '.f..h.ww.f.',
      '....hh...f.',
      '.F......ff.',
      '....ww.....',
      '..f.ww..h..',
      '...........',
    ],
    heroes: [['knight', 1, 4], ['cavalry', 1, 6], ['archer', 0, 3], ['mage', 0, 5], ['cleric', 1, 3]],
    foes: [['bandit', 8, 2], ['bandit', 9, 5], ['wolf', 8, 6], ['darkarcher', 10, 3], ['brute', 9, 4]],
  },
  {
    name: 'Stage 2 — Emberfall Keep',
    intro: 'The Ember Lord waits in his keep. End this!',
    map: [
      '..f....f...',
      '.ff..hh..f.',
      '....h..ww..',
      '.F....ww.F.',
      '.....hh....',
      '..f....f...',
      '.ff..ww..f.',
      '....ww.....',
    ],
    heroes: [['knight', 1, 4], ['cavalry', 1, 6], ['archer', 0, 3], ['mage', 0, 5], ['cleric', 1, 3]],
    foes: [['bandit', 7, 1], ['wolf', 8, 6], ['darkarcher', 10, 2], ['warlock', 9, 4], ['bandit', 8, 3], ['emberlord', 10, 4]],
  },
];

// ---------- state ----------
const S = {
  mode: 'title',        // title | play | stageclear | victory | defeat
  stage: 0, round: 1, t: 0,
  units: [], order: [], turnIdx: 0,
  phase: 'idle',        // idle | move | act | anim | enemy
  selected: null, moveTiles: new Map(), targets: [],
  hover: null, forecast: null,
  anim: null, queue: [], floaters: [], log: [],
  message: '', messageT: 0, muted: false, shake: 0,
  heroLevels: {},       // class -> level, persists across stages
};
let uid = 1;
function makeUnit(cls, side, x, y) {
  const c = CLASSES[cls];
  const lv = side === 'hero' ? (S.heroLevels[cls] || 1) : 1;
  const bonus = lv - 1;
  return {
    id: uid++, cls, side, x, y, px: x, py: y,
    name: c.label, level: lv,
    hp: c.hp + bonus * 3, maxHp: c.hp + bonus * 3,
    atk: c.atk + bonus, def: c.def + Math.floor(bonus / 2),
    mov: c.mov, range: c.range, spd: c.spd,
    acted: false, alive: true, flash: 0, lunge: 0, lungeDir: 1,
  };
}
function loadStage(i) {
  const st = STAGES[i];
  S.stage = i; S.round = 1; S.units = []; S.log = [];
  for (const [cls, x, y] of st.heroes) S.units.push(makeUnit(cls, 'hero', x, y));
  for (const [cls, x, y] of st.foes) S.units.push(makeUnit(cls, 'foe', x, y));
  S.mode = 'play';
  startRound();
  say(st.intro, 3.2);
  logLine(st.name);
}
function terrainAt(x, y) { return TERRAIN[STAGES[S.stage].map[y][x]]; }
function unitAt(x, y) { return S.units.find(u => u.alive && u.x === x && u.y === y); }
function current() { return S.order[S.turnIdx]; }
function say(msg, s = 2.6) { S.message = msg; S.messageT = s; }
function logLine(msg) { S.log.unshift(msg); S.log = S.log.slice(0, 7); }

// ---------- movement & ranges ----------
function reachable(unit) {
  const dist = new Map([[unit.x + ',' + unit.y, 0]]);
  const frontier = [[unit.x, unit.y, 0]];
  while (frontier.length) {
    const [x, y, d] = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const cost = TERRAIN[STAGES[S.stage].map[ny][nx]].cost;
      if (cost > 50) continue;
      const occ = unitAt(nx, ny);
      if (occ && occ.side !== unit.side) continue;      // foes block
      const nd = d + cost;
      if (nd > unit.mov) continue;
      const key = nx + ',' + ny;
      if (dist.has(key) && dist.get(key) <= nd) continue;
      dist.set(key, nd);
      frontier.push([nx, ny, nd]);
    }
  }
  // cannot stop on an occupied tile
  for (const key of [...dist.keys()]) {
    const [x, y] = key.split(',').map(Number);
    const occ = unitAt(x, y);
    if (occ && occ !== unit) dist.delete(key);
  }
  return dist;
}
function rangeTiles(x, y, range, hillBonus) {
  const [lo, hi] = [range[0], range[1] + hillBonus];
  const out = [];
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
    const d = Math.abs(tx - x) + Math.abs(ty - y);
    if (d >= lo && d <= hi) out.push([tx, ty]);
  }
  return out;
}
function hillRangeBonus(unit, x, y) {
  return STAGES[S.stage].map[y][x] === 'h' && unit.range[1] > 1 ? 1 : 0;
}
function targetsFrom(unit, x, y) {
  const tiles = rangeTiles(x, y, unit.range, hillRangeBonus(unit, x, y));
  const foes = [], allies = [];
  for (const [tx, ty] of tiles) {
    const u = unitAt(tx, ty);
    if (!u) continue;
    if (u.side !== unit.side) foes.push(u);
    else if (CLASSES[unit.cls].heal && u.hp < u.maxHp) allies.push(u);
  }
  return { foes, allies };
}

// ---------- combat ----------
function forecast(att, def, fromX = att.x, fromY = att.y) {
  const attT = terrainAt(fromX, fromY), defT = terrainAt(def.x, def.y);
  const dmg = Math.max(1, att.atk + attT.atk - (def.def + defT.def));
  const hit = clamp(92 - defT.evade - (def.spd - att.spd) * 2, 55, 98);
  const dist = Math.abs(def.x - fromX) + Math.abs(def.y - fromY);
  const canCounter = def.alive && dist >= def.range[0] &&
    dist <= def.range[1] + hillRangeBonus(def, def.x, def.y);
  let counter = null;
  if (canCounter) {
    const cdmg = Math.max(1, def.atk + defT.atk - (att.def + attT.def));
    counter = { dmg: cdmg, hit: clamp(92 - attT.evade - (att.spd - def.spd) * 2, 55, 98) };
  }
  return { dmg, hit, crit: 10, counter, kills: dmg >= def.hp };
}
function strike(att, def, done) {
  const f = forecast(att, def);
  att.lunge = 1; att.lungeDir = def.x >= att.x ? 1 : -1;
  sfx.weapon(CLASSES[att.cls].weapon);
  queueAnim(0.34, () => {
    if (rnd() * 100 < f.hit) {
      const crit = rnd() * 100 < f.crit;
      const dmg = Math.round(f.dmg * (crit ? 1.6 : 1));
      def.hp -= dmg; def.flash = 1;
      floater(def.x, def.y, crit ? `${dmg}!` : `${dmg}`, crit ? '#ffd94d' : '#ffffff');
      if (crit) { S.shake = 4; sfx.crit(); }
      logLine(`${att.name} hits ${def.name} for ${dmg}${crit ? ' (crit!)' : ''}.`);
      if (def.hp <= 0) killUnit(def, att);
    } else {
      floater(def.x, def.y, 'MISS', '#b8c4d4');
      logLine(`${att.name} misses ${def.name}.`);
    }
    done && done(f);
  });
}
function killUnit(u, by) {
  u.alive = false; u.hp = 0;
  floater(u.x, u.y, 'KO', '#ff8a7a');
  logLine(`${u.name} is defeated!`);
  sfx.death();
  if (u.side === 'foe' && by && by.side === 'hero') {
    S.heroLevels[by.cls] = (S.heroLevels[by.cls] || 1) + 1;
    floater(by.x, by.y, 'LV UP', '#8ce8a8');
  }
}
function doAttack(att, def) {
  S.phase = 'anim';
  strike(att, def, f => {
    if (def.alive && f.counter) {
      queueAnim(0.3, () => strike(def, att, () => endTurn()));
    } else endTurn();
  });
}
function doHeal(cleric, ally) {
  S.phase = 'anim';
  cleric.lunge = 1; cleric.lungeDir = ally.x >= cleric.x ? 1 : -1;
  sfx.heal();
  queueAnim(0.4, () => {
    const amt = Math.min(CLASSES.cleric.heal, ally.maxHp - ally.hp);
    ally.hp += amt;
    floater(ally.x, ally.y, `+${amt}`, '#8ce8a8');
    logLine(`${cleric.name} heals ${ally.name} for ${amt}.`);
    endTurn();
  });
}
function floater(x, y, text, color) {
  S.floaters.push({ x: OX + x * TILE + TILE / 2, y: OY + y * TILE + 8, text, color, t: 0 });
}
function queueAnim(dur, fn) { S.queue.push({ t: dur, fn }); }

// ---------- turn flow ----------
function startRound() {
  S.order = S.units.filter(u => u.alive)
    .sort((a, b) => b.spd - a.spd || (a.side === 'hero' ? -1 : 1));
  for (const u of S.order) u.acted = false;
  S.turnIdx = 0;
  beginTurn();
}
function beginTurn() {
  // skip the dead
  while (S.turnIdx < S.order.length && !S.order[S.turnIdx].alive) S.turnIdx++;
  if (checkEnd()) return;
  if (S.turnIdx >= S.order.length) {
    S.round++;
    for (const u of S.units) {
      if (u.alive && terrainAt(u.x, u.y).heal && u.hp < u.maxHp) {
        const amt = Math.min(terrainAt(u.x, u.y).heal, u.maxHp - u.hp);
        u.hp += amt; floater(u.x, u.y, `+${amt}`, '#8ce8a8');
      }
    }
    logLine(`— Round ${S.round} —`);
    startRound();
    return;
  }
  const u = current();
  S.selected = null; S.forecast = null; S.targets = [];
  if (u.side === 'hero') {
    S.phase = 'move';
    S.selected = u;
    S.moveTiles = reachable(u);
    say(`${u.name}'s turn — click a blue tile to move.`, 2.2);
  } else {
    S.phase = 'enemy';
    queueAnim(0.55, () => enemyAct(u));
  }
}
function endTurn() {
  const u = current();
  if (u) u.acted = true;
  S.selected = null; S.forecast = null; S.targets = [];
  S.turnIdx++;
  S.phase = 'idle';
  queueAnim(0.28, beginTurn);
}
function checkEnd() {
  const heroes = S.units.some(u => u.alive && u.side === 'hero');
  const foes = S.units.some(u => u.alive && u.side === 'foe');
  if (!foes && S.mode === 'play') {
    S.mode = S.stage >= STAGES.length - 1 ? 'victory' : 'stageclear';
    sfx.victory();
    return true;
  }
  if (!heroes && S.mode === 'play') { S.mode = 'defeat'; sfx.defeat(); return true; }
  return false;
}

// ---------- enemy AI ----------
function enemyAct(u) {
  if (!u.alive) { endTurn(); return; }
  const heroes = S.units.filter(h => h.alive && h.side === 'hero');
  const tiles = reachable(u);
  let best = null;
  for (const key of tiles.keys()) {
    const [x, y] = key.split(',').map(Number);
    const { foes } = targetsFrom(u, x, y);
    const nearest = Math.min(...heroes.map(h => Math.abs(h.x - x) + Math.abs(h.y - y)));
    const terr = terrainAt(x, y);
    let score = -nearest * 10 + terr.def * 3 + (terr.heal ? 4 : 0);
    if (foes.length) {
      const weakest = Math.min(...foes.map(f => f.hp));
      score += 1000 - weakest * 4;
      if (foes.some(f => forecast(u, f, x, y).kills)) score += 500;
    }
    if (CLASSES[u.cls].boss && S.round <= 1) score -= Math.abs(x - u.x) * 30; // boss waits a beat
    if (!best || score > best.score) best = { x, y, score };
  }
  const from = { x: u.x, y: u.y };
  u.x = best.x; u.y = best.y;
  animateMove(u, from, () => {
    const { foes } = targetsFrom(u, u.x, u.y);
    if (foes.length) {
      foes.sort((a, b) => a.hp - b.hp);
      doAttack(u, foes[0]);
    } else {
      logLine(`${u.name} advances.`);
      endTurn();
    }
  });
}
function animateMove(u, from, done) {
  S.phase = 'anim';
  const steps = Math.max(1, Math.abs(u.x - from.x) + Math.abs(u.y - from.y));
  let t = 0;
  const dur = 0.16 * steps;
  S.anim = {
    update(dt) {
      t += dt;
      const f = clamp(t / dur, 0, 1);
      u.px = from.x + (u.x - from.x) * f;
      u.py = from.y + (u.y - from.y) * f;
      if (f >= 1) { u.px = u.x; u.py = u.y; S.anim = null; done && done(); }
    },
  };
  sfx.steps();
}

// ---------- audio ----------
let AC = null;
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch { AC = null; } }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(freq, dur, type = 'sine', gain = 0.1, slideTo = null, delay = 0) {
  if (S.muted || !audio()) return;
  const t0 = AC.currentTime + delay;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(AC.destination); o.start(t0); o.stop(t0 + dur + 0.02);
}
const sfx = {
  select() { tone(880, 0.06, 'triangle', 0.05); },
  steps() { tone(300, 0.05, 'triangle', 0.03); tone(260, 0.05, 'triangle', 0.03, null, 0.09); },
  weapon(kind) {
    if (kind === 'bow') tone(1200, 0.14, 'sine', 0.08, 500);
    else if (kind === 'staff') { tone(660, 0.22, 'sine', 0.1, 1320); tone(990, 0.18, 'triangle', 0.06, 1568, 0.05); }
    else tone(1500, 0.1, 'square', 0.04, 700);
  },
  crit() { tone(1568, 0.16, 'square', 0.07); },
  heal() { [659, 880, 1175].forEach((f, i) => tone(f, 0.18, 'sine', 0.08, null, i * 0.08)); },
  death() { tone(392, 0.3, 'triangle', 0.1, 196); },
  victory() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.26, 'triangle', 0.11, null, i * 0.11)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.1, null, i * 0.14)); },
};

// ---------- update ----------
function update(dt) {
  S.t += dt;
  if (S.messageT > 0) S.messageT -= dt;
  S.shake = Math.max(0, S.shake - dt * 22);
  for (const u of S.units) {
    u.flash = Math.max(0, u.flash - dt * 3);
    u.lunge = Math.max(0, u.lunge - dt * 3.2);
  }
  S.floaters = S.floaters.filter(f => (f.t += dt, f.y -= dt * 44, f.t < 1.15));
  if (S.anim) S.anim.update(dt);
  else if (S.queue.length) {
    const q = S.queue[0];
    q.t -= dt;
    if (q.t <= 0) { S.queue.shift(); q.fn(); }
  }
}

// ---------- drawing ----------
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
function fitCanvas() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
addEventListener('resize', fitCanvas); fitCanvas();

function drawUnit(u) {
  const c = CLASSES[u.cls];
  const bob = current() === u && S.mode === 'play' ? Math.abs(Math.sin(S.t * 5)) * 4 : 0;
  const x = OX + u.px * TILE + TILE / 2 + u.lunge * u.lungeDir * 13;
  const y = OY + u.py * TILE + TILE / 2 - bob;
  const s = c.boss ? 1.22 : 1;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  // base ring
  ctx.fillStyle = u.side === 'hero' ? 'rgba(63,111,181,0.9)' : 'rgba(181,63,53,0.9)';
  ctx.beginPath(); ctx.ellipse(0, 22, 21, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2; ctx.stroke();
  // cloak
  ctx.fillStyle = u.flash > 0.4 ? '#ffffff' : c.cloak;
  ctx.beginPath();
  ctx.moveTo(0, -16); ctx.quadraticCurveTo(17, -8, 15, 20);
  ctx.quadraticCurveTo(0, 26, -15, 20); ctx.quadraticCurveTo(-17, -8, 0, -16);
  ctx.fill();
  ctx.fillStyle = c.trim; ctx.fillRect(-15, 13, 30, 5);
  // head
  ctx.fillStyle = u.side === 'hero' ? '#eec39a' : '#c9a37e';
  ctx.beginPath(); ctx.arc(0, -20, 10.5, 0, Math.PI * 2); ctx.fill();
  // headgear by class
  ctx.fillStyle = c.trim;
  if (u.cls === 'knight') { ctx.fillRect(-11, -32, 22, 9); ctx.fillStyle = '#b5443c'; ctx.fillRect(-2, -40, 5, 9); }
  else if (u.cls === 'mage' || u.cls === 'warlock' || u.cls === 'emberlord') {
    ctx.beginPath(); ctx.moveTo(-13, -26); ctx.lineTo(3, -46); ctx.lineTo(13, -26); ctx.closePath(); ctx.fill();
    ctx.fillRect(-15, -28, 30, 4);
  } else if (u.cls === 'cleric') { ctx.beginPath(); ctx.arc(0, -27, 9, Math.PI, Math.PI * 2); ctx.fill(); }
  else if (u.cls === 'archer' || u.cls === 'darkarcher') {
    ctx.beginPath(); ctx.arc(0, -24, 12, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  } else if (c.boss) {
    ctx.fillStyle = '#f2c14e';
    for (const dx of [-9, -3, 3, 9]) { ctx.beginPath(); ctx.moveTo(dx - 3, -28); ctx.lineTo(dx, -40); ctx.lineTo(dx + 3, -28); ctx.fill(); }
    ctx.fillRect(-12, -30, 24, 5);
  } else { ctx.fillRect(-11, -31, 22, 7); }
  // eyes
  ctx.fillStyle = '#26303c';
  ctx.beginPath(); ctx.arc(-3.6, -19, 1.7, 0, Math.PI * 2); ctx.arc(3.6, -19, 1.7, 0, Math.PI * 2); ctx.fill();
  // weapon
  ctx.strokeStyle = '#5a4230'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  const wx = 15, wy = -4;
  if (c.weapon === 'sword') {
    ctx.strokeStyle = '#cfd8e2'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(wx, wy + 8); ctx.lineTo(wx + 9, wy - 16); ctx.stroke();
    ctx.strokeStyle = '#8a6742'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(wx - 4, wy + 3); ctx.lineTo(wx + 5, wy + 6); ctx.stroke();
  } else if (c.weapon === 'spear') {
    ctx.beginPath(); ctx.moveTo(wx, wy + 16); ctx.lineTo(wx + 5, wy - 24); ctx.stroke();
    ctx.fillStyle = '#cfd8e2';
    ctx.beginPath(); ctx.moveTo(wx + 5, wy - 32); ctx.lineTo(wx + 1, wy - 22); ctx.lineTo(wx + 9, wy - 22); ctx.fill();
  } else if (c.weapon === 'bow') {
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(wx + 2, wy - 2, 15, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.4;
    const a = 1.25;
    ctx.beginPath();
    ctx.moveTo(wx + 2 + Math.cos(-a) * 15, wy - 2 + Math.sin(-a) * 15);
    ctx.lineTo(wx + 2 + Math.cos(a) * 15, wy - 2 + Math.sin(a) * 15); ctx.stroke();
  } else if (c.weapon === 'staff') {
    ctx.beginPath(); ctx.moveTo(wx, wy + 16); ctx.lineTo(wx + 4, wy - 20); ctx.stroke();
    ctx.fillStyle = u.side === 'hero' ? '#ffd94d' : '#c792ff';
    ctx.beginPath(); ctx.arc(wx + 4, wy - 25, 5.5, 0, Math.PI * 2); ctx.fill();
  } else if (c.weapon === 'axe') {
    ctx.beginPath(); ctx.moveTo(wx, wy + 12); ctx.lineTo(wx + 6, wy - 14); ctx.stroke();
    ctx.fillStyle = '#aeb9c6';
    ctx.beginPath(); ctx.arc(wx + 9, wy - 12, 8, -1.4, 1.2); ctx.lineTo(wx + 5, wy - 12); ctx.fill();
  } else if (c.weapon === 'mace') {
    ctx.beginPath(); ctx.moveTo(wx, wy + 10); ctx.lineTo(wx + 6, wy - 8); ctx.stroke();
    ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(wx + 7, wy - 13, 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // HP bar
  const bw = 46, bx = OX + u.px * TILE + TILE / 2 - bw / 2, by = OY + u.py * TILE + TILE - 9;
  ctx.fillStyle = 'rgba(20,26,34,0.75)';
  ctx.beginPath(); ctx.roundRect(bx - 1, by - 1, bw + 2, 8, 4); ctx.fill();
  const frac = clamp(u.hp / u.maxHp, 0, 1);
  ctx.fillStyle = frac > 0.5 ? '#6fce62' : frac > 0.25 ? '#f2c14e' : '#e4572e';
  ctx.beginPath(); ctx.roundRect(bx, by, Math.max(6, bw * frac), 6, 3); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`${u.hp}`, OX + u.px * TILE + TILE / 2, by - 4);
}

function drawBoard() {
  // backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#2c2745'); bg.addColorStop(1, '#1a1626');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.save();
  if (S.shake > 0) ctx.translate((rnd() - 0.5) * S.shake, (rnd() - 0.5) * S.shake);

  const map = STAGES[S.stage].map;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const ch = map[y][x], terr = TERRAIN[ch];
    const px = OX + x * TILE, py = OY + y * TILE;
    ctx.fillStyle = (x + y) % 2 ? terr.color : terr.dark;
    ctx.fillRect(px, py, TILE, TILE);
    if (ch === 'f') {
      ctx.fillStyle = '#2f5a2e';
      for (const [tx, ty, r] of [[20, 26, 13], [42, 20, 11], [32, 42, 12]]) {
        ctx.beginPath(); ctx.moveTo(px + tx, py + ty - r);
        ctx.lineTo(px + tx - r * 0.75, py + ty + r * 0.7);
        ctx.lineTo(px + tx + r * 0.75, py + ty + r * 0.7); ctx.closePath(); ctx.fill();
      }
    } else if (ch === 'h') {
      ctx.fillStyle = 'rgba(90,72,40,0.55)';
      ctx.beginPath(); ctx.moveTo(px + 8, py + 50); ctx.lineTo(px + 32, py + 16);
      ctx.lineTo(px + 56, py + 50); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.moveTo(px + 25, py + 26); ctx.lineTo(px + 32, py + 16);
      ctx.lineTo(px + 39, py + 26); ctx.quadraticCurveTo(px + 32, py + 31, px + 25, py + 26); ctx.fill();
    } else if (ch === 'w') {
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2.4;
      for (const wy of [20, 38]) {
        ctx.beginPath();
        for (let i = 0; i <= 4; i++) {
          const wx = px + 8 + i * 12, yy = py + wy + Math.sin(S.t * 2.4 + x + i) * 2.4;
          i === 0 ? ctx.moveTo(wx, yy) : ctx.lineTo(wx, yy);
        }
        ctx.stroke();
      }
    } else if (ch === 'F') {
      ctx.fillStyle = '#7d838d'; ctx.fillRect(px + 10, py + 14, 44, 38);
      ctx.fillStyle = '#9aa0a8';
      for (let i = 0; i < 4; i++) ctx.fillRect(px + 10 + i * 12, py + 6, 8, 10);
      ctx.fillStyle = '#5a4230'; ctx.fillRect(px + 26, py + 32, 12, 20);
      ctx.fillStyle = '#b5443c';
      ctx.beginPath(); ctx.moveTo(px + 32, py + 6); ctx.lineTo(px + 46, py + 10); ctx.lineTo(px + 32, py + 15); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(24,32,24,0.28)'; ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  }

  // move highlights
  if (S.phase === 'move' && S.selected) {
    ctx.fillStyle = 'rgba(70,150,255,0.52)';
    for (const key of S.moveTiles.keys()) {
      const [x, y] = key.split(',').map(Number);
      ctx.beginPath(); ctx.roundRect(OX + x * TILE + 3, OY + y * TILE + 3, TILE - 6, TILE - 6, 8); ctx.fill();
    }
  }
  // attack / heal highlights
  if (S.phase === 'act' && S.selected) {
    const u = S.selected;
    ctx.fillStyle = 'rgba(255,90,70,0.30)';
    for (const [x, y] of rangeTiles(u.x, u.y, u.range, hillRangeBonus(u, u.x, u.y))) {
      ctx.beginPath(); ctx.roundRect(OX + x * TILE + 3, OY + y * TILE + 3, TILE - 6, TILE - 6, 8); ctx.fill();
    }
    for (const t of S.targets) {
      const heal = t.side === u.side;
      ctx.strokeStyle = heal ? '#8ce8a8' : '#ff5040';
      ctx.lineWidth = 3.4;
      const pulse = 2 + Math.sin(S.t * 6) * 1.6;
      ctx.beginPath();
      ctx.roundRect(OX + t.x * TILE + 2 - pulse / 2, OY + t.y * TILE + 2 - pulse / 2,
        TILE - 4 + pulse, TILE - 4 + pulse, 10);
      ctx.stroke();
    }
  }
  // current unit marker
  const cur = current();
  if (cur && cur.alive && S.mode === 'play') {
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(OX + cur.px * TILE + TILE / 2, OY + cur.py * TILE + TILE - 12, 24, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd94d';
    const ay = OY + cur.py * TILE - 14 + Math.sin(S.t * 5) * 3;
    ctx.beginPath();
    ctx.moveTo(OX + cur.px * TILE + TILE / 2 - 8, ay);
    ctx.lineTo(OX + cur.px * TILE + TILE / 2 + 8, ay);
    ctx.lineTo(OX + cur.px * TILE + TILE / 2, ay + 10);
    ctx.fill();
  }
  // hover tile
  if (S.hover && S.mode === 'play') {
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2.4;
    ctx.strokeRect(OX + S.hover.x * TILE + 2, OY + S.hover.y * TILE + 2, TILE - 4, TILE - 4);
  }

  const sorted = [...S.units].filter(u => u.alive).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(u);

  // floaters
  ctx.font = '900 24px system-ui, sans-serif'; ctx.textAlign = 'center';
  for (const f of S.floaters) {
    ctx.globalAlpha = clamp(1.15 - f.t, 0, 1);
    ctx.fillStyle = f.color;
    ctx.strokeStyle = 'rgba(20,20,30,0.8)'; ctx.lineWidth = 4;
    ctx.strokeText(f.text, f.x, f.y); ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawTopBar() {
  ctx.fillStyle = 'rgba(22,18,38,0.88)';
  ctx.beginPath(); ctx.roundRect(18, 14, W - 36, 88, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#f4e9d4'; ctx.font = '800 24px Georgia, serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('Emberfall Tactics', 40, 42);
  ctx.fillStyle = '#b8aed4'; ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText(`${STAGES[S.stage].name} · Round ${S.round}`, 40, 74);
  // turn order chips
  ctx.fillStyle = '#8f86b8'; ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText('TURN ORDER', 372, 32);
  S.order.forEach((u, i) => {
    const cx = 372 + i * 62, cy = 66;
    const isCur = i === S.turnIdx && S.mode === 'play';
    ctx.fillStyle = !u.alive ? 'rgba(90,90,100,0.35)'
      : u.side === 'hero' ? 'rgba(63,111,181,0.85)' : 'rgba(181,63,53,0.85)';
    ctx.beginPath(); ctx.roundRect(cx, cy - 24, 54, 48, 10); ctx.fill();
    if (isCur) { ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3.4; ctx.stroke(); }
    ctx.globalAlpha = u.acted || !u.alive ? 0.45 : 1;
    ctx.fillStyle = '#fff'; ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(u.name.split(' ')[0].slice(0, 7), cx + 27, cy - 8);
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(u.alive ? `${u.hp} HP` : 'KO', cx + 27, cy + 12);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  });
}

function drawPanel() {
  const x = PANEL_X, w = W - PANEL_X - 18;
  ctx.fillStyle = 'rgba(22,18,38,0.88)';
  ctx.beginPath(); ctx.roundRect(x, OY, w, ROWS * TILE, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 2; ctx.stroke();
  const focus = (S.hover && unitAt(S.hover.x, S.hover.y)) || S.selected || current();
  let y = OY + 22;
  if (focus) {
    const c = CLASSES[focus.cls];
    ctx.fillStyle = focus.side === 'hero' ? '#9cc4f5' : '#f5a49c';
    ctx.font = '800 26px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(focus.name, x + 22, y + 12);
    ctx.fillStyle = '#b8aed4'; ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(focus.side === 'hero' ? `Hero · Lv ${focus.level}` : 'Ember Horde', x + 22, y + 40);
    const terr = terrainAt(focus.x, focus.y);
    const rows = [
      ['HP', `${focus.hp} / ${focus.maxHp}`],
      ['ATK / DEF', `${focus.atk} / ${focus.def}`],
      ['Move', `${focus.mov}`],
      ['Range', focus.range[0] === focus.range[1] ? `${focus.range[0]}` : `${focus.range[0]}–${focus.range[1]}`],
      ['Speed', `${focus.spd}`],
      ['Terrain', `${terr.name}${terr.def ? ` (+${terr.def} def)` : ''}${terr.heal ? ' · heals' : ''}`],
    ];
    y += 66;
    for (const [k, v] of rows) {
      ctx.fillStyle = '#8f86b8'; ctx.font = '600 16px system-ui, sans-serif';
      ctx.fillText(k, x + 22, y);
      ctx.fillStyle = '#f4e9d4'; ctx.font = '700 17px system-ui, sans-serif'; ctx.textAlign = 'right';
      ctx.fillText(v, x + w - 22, y);
      ctx.textAlign = 'left';
      y += 27;
    }
    if (c.heal) {
      ctx.fillStyle = '#8ce8a8'; ctx.font = '600 15px system-ui, sans-serif';
      ctx.fillText(`Heals allies for ${c.heal}.`, x + 22, y); y += 24;
    }
  }
  // forecast
  if (S.forecast && S.selected) {
    const { att, def, f } = S.forecast;
    y += 8;
    ctx.fillStyle = 'rgba(255,209,102,0.14)';
    ctx.beginPath(); ctx.roundRect(x + 14, y - 18, w - 28, f.counter ? 118 : 88, 10); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText('FORECAST', x + 26, y);
    ctx.fillStyle = '#f4e9d4'; ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText(`${att.name} → ${def.name}: ${f.dmg} dmg · ${f.hit}% hit`, x + 26, y + 30);
    ctx.font = '600 15px system-ui, sans-serif'; ctx.fillStyle = '#b8aed4';
    ctx.fillText(f.kills ? 'That would finish them!' : `Crit ${f.crit}%`, x + 26, y + 56);
    if (f.counter) {
      ctx.fillStyle = '#f5a49c'; ctx.font = '700 16px system-ui, sans-serif';
      ctx.fillText(`Counter: ${f.counter.dmg} dmg · ${f.counter.hit}% hit`, x + 26, y + 84);
    }
    y += f.counter ? 116 : 86;
  }
  // buttons
  const buttons = [];
  if (S.mode === 'play' && S.phase === 'act' && S.selected) {
    buttons.push({ label: 'Wait (end turn)', action: 'wait' });
    buttons.push({ label: 'Undo move (Esc)', action: 'undo' });
  }
  if (S.mode === 'play') buttons.push({ label: 'Restart stage (R)', action: 'restart' });
  S._buttons = buttons;
  let by = OY + ROWS * TILE - 18 - buttons.length * 52;
  for (const b of buttons) {
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath(); ctx.roundRect(x + 18, by, w - 36, 44, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#f4e9d4'; ctx.font = '700 18px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(b.label, x + w / 2, by + 23);
    ctx.textAlign = 'left';
    b.x = x + 18; b.y = by; b.w = w - 36; b.h = 44;
    by += 52;
  }
  // log (only as many lines as fit above the buttons)
  const buttonTop = OY + ROWS * TILE - 18 - buttons.length * 52;
  const logTop = Math.max(y + 16, OY + 330);
  const maxLines = clamp(Math.floor((buttonTop - 10 - (logTop + 26)) / 23) + 1, 0, 5);
  if (maxLines > 0) {
    ctx.fillStyle = '#8f86b8'; ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText('BATTLE LOG', x + 22, logTop);
    ctx.font = '500 15px system-ui, sans-serif';
    S.log.slice(0, maxLines).forEach((line, i) => {
      ctx.fillStyle = i === 0 ? '#e8e2f5' : 'rgba(184,174,212,0.75)';
      ctx.fillText(line.length > 44 ? line.slice(0, 43) + '…' : line, x + 22, logTop + 26 + i * 23);
    });
  }
}

function drawOverlay() {
  if (S.mode === 'title') {
    ctx.fillStyle = 'rgba(16,12,30,0.62)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f4e9d4'; ctx.font = '900 84px Georgia, serif';
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 4;
    ctx.fillText('Emberfall Tactics', W / 2, 220);
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.font = '600 25px system-ui, sans-serif'; ctx.fillStyle = '#ffd9a8';
    ctx.fillText('Five heroes. Two maps. One very rude Ember Lord.', W / 2, 276);
    ctx.font = '500 21px system-ui, sans-serif'; ctx.fillStyle = '#e8e2f5';
    ctx.fillText('Units act in speed order — watch the turn bar up top.', W / 2, 336);
    ctx.fillText('Click a blue tile to move, then strike, heal, or wait.', W / 2, 370);
    ctx.fillText('Forest hides you, hills help archers, forts heal. Mind the counterattack!', W / 2, 404);
    const pulse = 0.75 + Math.sin(S.t * 3) * 0.25;
    ctx.globalAlpha = pulse;
    ctx.font = '800 30px system-ui, sans-serif'; ctx.fillStyle = '#ffd94d';
    ctx.fillText('Click to begin Stage 1', W / 2, 478);
    ctx.globalAlpha = 1;
  } else if (S.mode === 'stageclear' || S.mode === 'victory' || S.mode === 'defeat') {
    ctx.fillStyle = 'rgba(16,12,30,0.58)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    const title = S.mode === 'victory' ? 'Victory!' : S.mode === 'stageclear' ? 'Stage Clear!' : 'Defeat…';
    ctx.fillStyle = S.mode === 'defeat' ? '#f5a49c' : '#ffd94d';
    ctx.font = '900 76px Georgia, serif';
    ctx.fillText(title, W / 2, 262);
    ctx.font = '600 24px system-ui, sans-serif'; ctx.fillStyle = '#e8e2f5';
    const heroesAlive = S.units.filter(u => u.alive && u.side === 'hero').length;
    ctx.fillText(
      S.mode === 'victory' ? `The Ember Lord falls. ${heroesAlive} heroes walk home in ${S.round} rounds.`
      : S.mode === 'stageclear' ? `The ford is yours in ${S.round} rounds. The keep awaits…`
      : 'The horde keeps the ford — this time.',
      W / 2, 322);
    const pulse = 0.75 + Math.sin(S.t * 3) * 0.25;
    ctx.globalAlpha = pulse;
    ctx.font = '800 28px system-ui, sans-serif'; ctx.fillStyle = '#ffd94d';
    ctx.fillText(S.mode === 'stageclear' ? 'Click for Stage 2' : 'Click to play again', W / 2, 402);
    ctx.globalAlpha = 1;
  }
  if (S.messageT > 0 && S.message && S.mode === 'play') {
    ctx.font = '700 22px system-ui, sans-serif';
    const tw = ctx.measureText(S.message).width;
    ctx.fillStyle = 'rgba(22,18,38,0.85)';
    ctx.beginPath(); ctx.roundRect(OX + (COLS * TILE) / 2 - tw / 2 - 22, OY + ROWS * TILE + 14, tw + 44, 42, 12); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(S.message, OX + (COLS * TILE) / 2, OY + ROWS * TILE + 36);
  }
}

function draw() {
  drawBoard();
  drawTopBar();
  drawPanel();
  drawOverlay();
}

// ---------- input ----------
function tileFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  const mx = (e.clientX - rect.left) / rect.width * W;
  const my = (e.clientY - rect.top) / rect.height * H;
  const tx = Math.floor((mx - OX) / TILE), ty = Math.floor((my - OY) / TILE);
  return { mx, my, tx, ty, inside: tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS };
}
let undoFrom = null;
function heroMoveTo(u, x, y) {
  undoFrom = { x: u.x, y: u.y };
  const from = { x: u.x, y: u.y };
  u.x = x; u.y = y;
  animateMove(u, from, () => {
    const { foes, allies } = targetsFrom(u, u.x, u.y);
    S.targets = [...foes, ...allies];
    S.phase = 'act';
    say(S.targets.length ? 'Choose a target, or Wait.' : 'No target in range — Wait to end turn.', 2.4);
  });
}
canvas.addEventListener('pointermove', e => {
  const { tx, ty, inside } = tileFromEvent(e);
  S.hover = inside ? { x: tx, y: ty } : null;
  S.forecast = null;
  if (S.phase === 'act' && S.selected && inside) {
    const t = unitAt(tx, ty);
    if (t && S.targets.includes(t) && t.side !== S.selected.side) {
      S.forecast = { att: S.selected, def: t, f: forecast(S.selected, t) };
    }
  }
});
canvas.addEventListener('pointerdown', e => {
  audio();
  const { mx, my, tx, ty, inside } = tileFromEvent(e);
  if (S.mode === 'title') { loadStage(0); return; }
  if (S.mode === 'stageclear') { loadStage(S.stage + 1); return; }
  if (S.mode === 'victory' || S.mode === 'defeat') { S.heroLevels = {}; loadStage(0); return; }
  if (S.mode !== 'play') return;
  for (const b of S._buttons || []) {
    if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
      if (b.action === 'wait' && S.phase === 'act') endTurn();
      else if (b.action === 'undo') undoMove();
      else if (b.action === 'restart') loadStage(S.stage);
      return;
    }
  }
  if (!inside) return;
  const u = current();
  if (!u || u.side !== 'hero') return;
  if (S.phase === 'move' && S.selected === u) {
    if (S.moveTiles.has(tx + ',' + ty)) { sfx.select(); heroMoveTo(u, tx, ty); }
  } else if (S.phase === 'act' && S.selected === u) {
    const t = unitAt(tx, ty);
    if (t && S.targets.includes(t)) {
      if (t.side === u.side) doHeal(u, t);
      else doAttack(u, t);
    }
  }
});
function undoMove() {
  const u = current();
  if (S.phase !== 'act' || !u || !undoFrom) return;
  u.x = undoFrom.x; u.y = undoFrom.y; u.px = u.x; u.py = u.y;
  S.phase = 'move';
  S.moveTiles = reachable(u);
  S.targets = []; S.forecast = null;
}
canvas.addEventListener('contextmenu', e => { e.preventDefault(); undoMove(); });
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'escape') undoMove();
  else if (k === 'm') { S.muted = !S.muted; say(S.muted ? 'Sound off' : 'Sound on', 1.4); }
  else if (k === 'r' && S.mode === 'play') loadStage(S.stage);
  else if (k === ' ' && S.mode === 'title') { audio(); loadStage(0); }
});

// ---------- screenshot scenes (?shot=...) ----------
function setupShot(name) {
  S.heroLevels = { knight: 2, archer: 2 };
  if (name === 'stage2') {
    loadStage(1);
    S.queue = []; S.anim = null;
    S.round = 3;
    const hurt = [['knight', 24], ['mage', 12], ['bandit', 15], ['emberlord', 44]];
    for (const [cls, hp] of hurt) {
      const u = S.units.find(x => x.cls === cls);
      if (u) u.hp = hp;
    }
    // put a hero mid-move-range display
    const cav = S.units.find(u => u.cls === 'cavalry');
    S.order = [...S.units].sort((a, b) => b.spd - a.spd);
    S.turnIdx = S.order.indexOf(cav);
    S.selected = cav; S.phase = 'move'; S.moveTiles = reachable(cav);
    logLine('Cavalry charges the flank!');
    logLine('Warlock singes Mage for 7.');
  } else if (name === 'victory') {
    loadStage(1);
    S.queue = []; S.anim = null;
    for (const u of S.units) if (u.side === 'foe') { u.alive = false; u.hp = 0; }
    S.round = 6; S.mode = 'victory';
  } else {
    loadStage(0);
    S.queue = []; S.anim = null;
    S.round = 2;
    // mid-battle positions
    const place = (cls, x, y, hp) => {
      const u = S.units.find(v => v.cls === cls);
      u.x = x; u.y = y; u.px = x; u.py = y; if (hp) u.hp = hp;
      return u;
    };
    place('knight', 5, 4, 26);
    place('cavalry', 4, 7, 21);
    place('archer', 3, 3, 21);
    place('mage', 3, 5, 15);
    place('cleric', 4, 4, 20);
    place('bandit', 7, 3, 17);
    place('wolf', 7, 6, 22);
    place('darkarcher', 9, 3, 20);
    place('brute', 8, 4, 38);
    const secondBandit = S.units.filter(u => u.cls === 'bandit')[1];
    secondBandit.x = 8; secondBandit.y = 6; secondBandit.px = 8; secondBandit.py = 6; secondBandit.hp = 9;
    S.order = [...S.units].sort((a, b) => b.spd - a.spd || (a.side === 'hero' ? -1 : 1));
    logLine('Archer hits Bandit for 6.');
    logLine('Knight holds the ford.');
    if (name === 'forecast') {
      const knight = S.units.find(u => u.cls === 'knight');
      const brute = S.units.find(u => u.cls === 'brute');
      knight.x = 7; knight.y = 4; knight.px = 7; knight.py = 4;
      S.turnIdx = S.order.indexOf(knight);
      S.selected = knight; S.phase = 'act';
      const { foes, allies } = targetsFrom(knight, knight.x, knight.y);
      S.targets = [...foes, ...allies];
      S.hover = { x: brute.x, y: brute.y };
      S.forecast = { att: knight, def: brute, f: forecast(knight, brute) };
    } else {
      const cav = S.units.find(u => u.cls === 'cavalry');
      S.turnIdx = S.order.indexOf(cav);
      S.selected = cav; S.phase = 'move'; S.moveTiles = reachable(cav);
    }
  }
  S.message = ''; S.messageT = 0;
  for (let i = 0; i < 40; i++) update(1 / 60);
  S.queue = []; S.anim = null;
}

// ---------- main loop ----------
const shot = params.get('shot');
if (shot) {
  setupShot(shot);
  draw();
} else {
  loadStage(0);
  S.mode = 'title';
  let last = performance.now();
  const frame = now => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
