// Bang! rules engine (base game + 16 characters). Pure functions over a JSON state.

export const NAMES: Record<string, string> = {
  BANG: 'Бенг!', MISSED: 'Мимо!', BEER: 'Пиво', SALOON: 'Салун', STAGECOACH: 'Диліжанс',
  WELLSFARGO: 'Wells Fargo', PANIC: 'Паніка!', CATBALOU: 'Кет Балу', GATLING: 'Гатлінг',
  INDIANS: 'Індіанці!', DUEL: 'Дуель', STORE: 'Магазин', JAIL: 'Вʼязниця', DYNAMITE: 'Динаміт',
  BARREL: 'Бочка', MUSTANG: 'Мустанг', SCOPE: 'Приціл', VOLCANIC: 'Volcanic',
  SCHOFIELD: 'Schofield', REMINGTON: 'Remington', CARABINE: 'Carabine', WINCHESTER: 'Winchester',
};
const COUNTS: Record<string, number> = {
  BANG: 25, MISSED: 12, BEER: 6, SALOON: 1, STAGECOACH: 2, WELLSFARGO: 1, PANIC: 4, CATBALOU: 4,
  GATLING: 1, INDIANS: 2, DUEL: 3, STORE: 2, JAIL: 3, DYNAMITE: 1, BARREL: 2, MUSTANG: 2, SCOPE: 1,
  VOLCANIC: 2, SCHOFIELD: 3, REMINGTON: 1, CARABINE: 1, WINCHESTER: 1,
};
export const WEAPONS: Record<string, number> = { VOLCANIC: 1, SCHOFIELD: 2, REMINGTON: 3, CARABINE: 4, WINCHESTER: 5 };
const BLUE = new Set(['JAIL', 'DYNAMITE', 'BARREL', 'MUSTANG', 'SCOPE', ...Object.keys(WEAPONS)]);
const SUITS = ['♠', '♥', '♦', '♣'];
const ROLES: Record<number, string> = {
  2: 'SO', 3: 'SOR', 4: 'SROO', 5: 'SROOD', 6: 'SROOOD', 7: 'SROOODD',
  8: 'SRROOODD', 9: 'SRROOOODD', 10: 'SRROOOODDD',
};
export const ROLE_NAMES: Record<string, string> = { S: 'Шериф', D: 'Помічник', O: 'Бандит', R: 'Ренегат' };

export const CHARS: Record<string, { name: string; hp: number; desc: string }> = {
  BART: { name: 'Залізний Білл', hp: 4, desc: 'За кожне втрачене життя бере карту з колоди' },
  BLACKJACK: { name: 'Шулер', hp: 4, desc: 'Показує другу взяту карту: якщо вона ♥ чи ♦, бере ще одну' },
  CALAMITY: { name: 'Дика Мері', hp: 4, desc: 'Бенг! і Мимо! для неї взаємозамінні' },
  ELGRINGO: { name: 'Чужинець', hp: 3, desc: 'Коли його ранить гравець, забирає карту з руки кривдника' },
  JESSE: { name: 'Кишеньковий злодій', hp: 4, desc: 'Першу карту ходу може взяти з руки будь-якого гравця' },
  JOURDONNAIS: { name: 'Ухильний Жак', hp: 4, desc: 'Має вбудовану Бочку' },
  KIT: { name: 'Розвідник', hp: 4, desc: 'Дивиться 3 верхні карти колоди, бере 2 з них' },
  LUCKY: { name: 'Везунчик', hp: 4, desc: 'При перевірках відкриває 2 карти й бере кращу' },
  PAUL: { name: 'Невловимий Пол', hp: 3, desc: 'Має вбудованого Мустанга: його бачать на 1 далі' },
  PEDRO: { name: 'Збирач Педро', hp: 4, desc: 'Першу карту ходу може взяти з відбою' },
  ROSE: { name: 'Снайперка Роза', hp: 4, desc: 'Має вбудований Приціл: бачить усіх на 1 ближче' },
  SID: { name: 'Живучий Сід', hp: 4, desc: 'Будь-коли може скинути 2 карти й отримати +1 життя' },
  SLAB: { name: 'Головоріз', hp: 4, desc: 'Від його Бенг! треба 2 Мимо!' },
  SUZY: { name: 'Мовчазна Сюзі', hp: 4, desc: 'Щойно рука стає порожньою, бере карту' },
  VULTURE: { name: 'Гробар', hp: 4, desc: 'Забирає всі карти гравців, які вибувають' },
  WILLY: { name: 'Швидкий Віллі', hp: 4, desc: 'Може грати скільки завгодно Бенг! за хід' },
};

export class GameError extends Error {}
const fail = (m: string): never => { throw new GameError(m); };

function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function token(): string { return crypto.randomUUID(); }

export function buildDeck(): any[] {
  const deck: any[] = []; let i = 0;
  for (const [name, n] of Object.entries(COUNTS)) for (let k = 0; k < n; k++, i++) {
    deck.push({ id: i, name, suit: SUITS[(i * 3) % 4], rank: 2 + ((i * 7) % 13) });
  }
  return shuffle(deck);
}

export function newRoom(code: string, hostName: string) {
  const host = mkPlayer(hostName);
  const state: any = { code, phase: 'lobby', hostId: host.id, players: [host], deck: [], discard: [], turn: null, bangs: 0, pending: null, log: [], winner: null, roleSet: '' };
  return { state, player: host };
}
function mkPlayer(name: string) {
  const n = String(name || '').trim().slice(0, 16);
  if (!n) fail('Введи імʼя');
  return { id: token().slice(0, 8), token: token(), name: n, role: null, char: null, charOptions: [], hp: 0, max: 0, hand: [], table: [], dead: false };
}
export function join(s: any, name: string) {
  if (s.phase !== 'lobby') fail('Гра вже почалась');
  if (s.players.length >= 10) fail('Стіл повний (10 гравців)');
  if (s.players.some((p: any) => p.name.toLowerCase() === String(name).trim().toLowerCase())) fail('Таке імʼя вже є');
  const p = mkPlayer(name); s.players.push(p); log(s, `${p.name} сів за стіл`); return p;
}
export function leave(s: any, pid: string) {
  if (s.phase !== 'lobby') fail('Гра вже йде');
  s.players = s.players.filter((p: any) => p.id !== pid);
  if (s.hostId === pid && s.players.length) s.hostId = s.players[0].id;
}

// lobby -> choose: roles dealt, each picks 1 of 2 characters
export function start(s: any, pid: string) {
  if (s.phase === 'play' || s.phase === 'choose') fail('Гра вже йде');
  if (pid !== s.hostId) fail('Почати може тільки той, хто створив кімнату');
  const n = s.players.length;
  if (n < 2) fail('Потрібно хоча б 2 гравці (для справжньої гри 4+)');
  const roles = shuffle(ROLES[n].split(''));
  const chars = shuffle(Object.keys(CHARS));
  s.deck = []; s.discard = []; s.log = []; s.winner = null; s.pending = null; s.turn = null; s.roleSet = ROLES[n];
  s.players.forEach((p: any, i: number) => {
    p.role = roles[i]; p.char = null; p.charOptions = [chars[i * 2 % chars.length], chars[(i * 2 + 1) % chars.length]];
    p.hp = 0; p.max = 0; p.hand = []; p.table = []; p.dead = false;
  });
  s.phase = 'choose';
  log(s, 'Ролі роздано. Кожен вибирає персонажа');
}
function choose(s: any, p: any, charId: string) {
  if (s.phase !== 'choose') fail('Вибір персонажа вже завершено');
  if (p.char) fail('Ти вже вибрав персонажа');
  if (!p.charOptions.includes(charId)) fail('Вибери одного з двох запропонованих');
  p.char = charId; log(s, `${p.name} вибрав персонажа`);
  if (s.players.every((q: any) => q.char)) beginGame(s);
}
function beginGame(s: any) {
  s.deck = buildDeck();
  s.players.forEach((p: any) => { p.max = CHARS[p.char].hp + (p.role === 'S' ? 1 : 0); p.hp = p.max; });
  s.players.forEach((p: any) => { for (let k = 0; k < p.hp; k++) p.hand.push(draw(s)); });
  s.phase = 'play';
  const sh = s.players.find((p: any) => p.role === 'S');
  log(s, `Гра почалась! Шериф — ${sh.name} (${CHARS[sh.char].name})`);
  s.turn = sh.id;
  beginTurn(s);
}

// ---------- helpers
function log(s: any, m: string) { s.log.push(m); if (s.log.length > 60) s.log.splice(0, s.log.length - 60); }
const P = (s: any, id: string) => s.players.find((p: any) => p.id === id);
const alive = (s: any) => s.players.filter((p: any) => !p.dead);
const cname = (c: any) => NAMES[c.name];
const is = (p: any, ch: string) => p && p.char === ch;
function draw(s: any) {
  if (!s.deck.length) {
    const top = s.discard.pop();
    s.deck = shuffle(s.discard); s.discard = top ? [top] : [];
    if (!s.deck.length) s.deck = buildDeck();
  }
  return s.deck.pop();
}
// a "draw!" check; Lucky flips two and keeps the better one
function check(s: any, p: any, why: string, good: (c: any) => boolean) {
  const c1 = draw(s); s.discard.push(c1);
  let c = c1;
  if (is(p, 'LUCKY')) { const c2 = draw(s); s.discard.push(c2); if (!good(c1) && good(c2)) c = c2; log(s, `${p.name} (Везунчик) відкриває дві: ${show(c1)} і ${show(c2)}`); }
  log(s, `${p.name}: перевірка (${why}) — ${show(c)}`);
  return c;
}
const show = (c: any) => `${cname(c)} ${c.suit}${rankStr(c.rank)}`;
export function rankStr(r: number) { return ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' } as any)[r] || String(r); }
const isHeart = (c: any) => c.suit === '♥';
const explodes = (c: any) => c.suit === '♠' && c.rank >= 2 && c.rank <= 9;
function takeFromHand(p: any, cardId: number) {
  const i = p.hand.findIndex((c: any) => c.id === cardId); if (i < 0) fail('Такої карти немає на руці');
  return p.hand.splice(i, 1)[0];
}
const has = (p: any, name: string) => p.table.some((c: any) => c.name === name);
// card names that count as "Missed!" / "Bang!" for this player when responding
const missNames = (p: any) => is(p, 'CALAMITY') ? ['MISSED', 'BANG'] : ['MISSED'];
const bangNames = (p: any) => is(p, 'CALAMITY') ? ['BANG', 'MISSED'] : ['BANG'];
const findAny = (p: any, names: string[]) => p.hand.find((c: any) => names.includes(c.name));
export function range(p: any) { const w = p.table.find((c: any) => WEAPONS[c.name]); return w ? WEAPONS[w.name] : 1; }
export function distance(s: any, a: any, b: any) {
  const ring = alive(s); const i = ring.indexOf(a), j = ring.indexOf(b);
  let d = Math.abs(i - j); d = Math.min(d, ring.length - d);
  if (has(b, 'MUSTANG')) d++; if (is(b, 'PAUL')) d++;
  if (has(a, 'SCOPE')) d--; if (is(a, 'ROSE')) d--;
  return Math.max(1, d);
}
function nextAlive(s: any, id: string) {
  const i = s.players.findIndex((p: any) => p.id === id);
  for (let k = 1; k <= s.players.length; k++) { const q = s.players[(i + k) % s.players.length]; if (!q.dead) return q; }
  return null;
}
function othersFrom(s: any, id: string) {
  const out: string[] = []; let q = nextAlive(s, id);
  while (q && q.id !== id) { out.push(q.id); q = nextAlive(s, q.id); }
  return out;
}
function suzy(s: any) {
  for (const p of alive(s)) if (is(p, 'SUZY') && !p.hand.length && s.phase === 'play') { p.hand.push(draw(s)); log(s, `${p.name} (Сюзі) бере карту, бо рука порожня`); }
}
// least useful cards first, for automatic discards
const VALUE: Record<string, number> = { BEER: 9, MISSED: 8, BANG: 7 };
const cheapest = (p: any, n: number) => [...p.hand].sort((a: any, b: any) => (VALUE[a.name] || 1) - (VALUE[b.name] || 1)).slice(0, n);

// ---------- damage, death, victory
function hit(s: any, t: any, src: any, n = 1) {
  t.hp -= n; log(s, `${t.name} втрачає ${n} життя`);
  while (t.hp <= 0) {
    const beer = alive(s).length > 2 && t.hand.find((c: any) => c.name === 'BEER');
    if (beer) { takeFromHand(t, beer.id); s.discard.push(beer); t.hp++; log(s, `${t.name} рятується Пивом`); continue; }
    if (is(t, 'SID') && t.hand.length >= 2) { for (const c of cheapest(t, 2)) { takeFromHand(t, c.id); s.discard.push(c); } t.hp++; log(s, `${t.name} (Сід) скидає 2 карти й рятується`); continue; }
    break;
  }
  if (t.hp <= 0) { die(s, t, src); return; }
  if (is(t, 'BART')) { for (let k = 0; k < n; k++) t.hand.push(draw(s)); log(s, `${t.name} (Білл) бере ${n} карт(у) за рану`); }
  if (is(t, 'ELGRINGO') && src && src !== t && !src.dead) {
    for (let k = 0; k < n && src.hand.length; k++) t.hand.push(src.hand.splice(Math.floor(Math.random() * src.hand.length), 1)[0]);
    log(s, `${t.name} (Чужинець) забирає карту в ${src.name}`);
  }
}
function die(s: any, t: any, killer: any) {
  t.dead = true; t.hp = 0;
  log(s, `☠ ${t.name} вибуває. Роль: ${ROLE_NAMES[t.role]}`);
  const loot = [...t.hand, ...t.table]; t.hand = []; t.table = [];
  const vul = alive(s).find((p: any) => is(p, 'VULTURE'));
  if (vul && loot.length) { vul.hand.push(...loot); log(s, `${vul.name} (Гробар) забирає всі карти ${t.name}`); }
  else s.discard.push(...loot);
  if (checkWin(s)) return;
  if (killer && !killer.dead && killer !== t) {
    if (t.role === 'O') { for (let k = 0; k < 3; k++) killer.hand.push(draw(s)); log(s, `${killer.name} отримує 3 карти за Бандита`); }
    if (t.role === 'D' && killer.role === 'S') {
      s.discard.push(...killer.hand, ...killer.table); killer.hand = []; killer.table = [];
      log(s, `Шериф убив свого Помічника і скидає всі карти`);
    }
  }
}
function checkWin(s: any) {
  const a = alive(s); const sh = s.players.find((p: any) => p.role === 'S');
  let w: string | null = null;
  if (sh.dead) w = a.length === 1 && a[0].role === 'R' ? 'R' : 'O';
  else if (!a.some((p: any) => p.role === 'O' || p.role === 'R')) w = 'S';
  if (!w) return false;
  s.phase = 'over'; s.pending = null;
  s.winner = w === 'S' ? 'Шериф і Помічники' : w === 'O' ? 'Бандити' : `Ренегат (${a[0].name})`;
  log(s, `🏆 Перемогли: ${s.winner}`);
  return true;
}

// ---------- turns
function beginTurn(s: any) {
  for (let guard = 0; guard < 50 && s.phase === 'play'; guard++) {
    const p = P(s, s.turn);
    if (p.dead) { s.turn = nextAlive(s, p.id).id; continue; }
    log(s, `— Хід: ${p.name}`);
    const dyn = p.table.find((c: any) => c.name === 'DYNAMITE');
    if (dyn) {
      const c = check(s, p, 'Динаміт', (x) => !explodes(x));
      p.table = p.table.filter((x: any) => x !== dyn);
      if (explodes(c)) {
        s.discard.push(dyn); log(s, `💥 Динаміт вибухає в руках ${p.name}!`);
        hit(s, p, null, 3);
        if (s.phase !== 'play') return;
        if (p.dead) { s.turn = nextAlive(s, p.id).id; continue; }
      } else {
        const nx = nextAlive(s, p.id); nx.table.push(dyn); log(s, `Динаміт переходить до ${nx.name}`);
      }
    }
    const jail = p.table.find((c: any) => c.name === 'JAIL');
    if (jail) {
      const c = check(s, p, 'Вʼязниця', isHeart);
      p.table = p.table.filter((x: any) => x !== jail); s.discard.push(jail);
      if (!isHeart(c)) { log(s, `${p.name} лишається у вʼязниці й пропускає хід`); s.turn = nextAlive(s, p.id).id; continue; }
      log(s, `${p.name} виходить з вʼязниці`);
    }
    s.bangs = 0;
    drawPhase(s, p);
    return;
  }
}
function drawPhase(s: any, p: any) {
  if (is(p, 'KIT')) { s.pending = { kind: 'kit', from: p.id, queue: [p.id], cards: [draw(s), draw(s), draw(s)] }; return; }
  if (is(p, 'JESSE') && alive(s).some((q: any) => q !== p && q.hand.length)) { s.pending = { kind: 'draw', from: p.id, queue: [p.id] }; return; }
  if (is(p, 'PEDRO') && s.discard.length) { s.pending = { kind: 'draw', from: p.id, queue: [p.id] }; return; }
  if (is(p, 'BLACKJACK')) {
    const a = draw(s), b = draw(s); p.hand.push(a, b);
    log(s, `${p.name} (Шулер) показує другу карту: ${show(b)}`);
    if (b.suit === '♥' || b.suit === '♦') { p.hand.push(draw(s)); log(s, `${p.name} бере ще одну карту`); }
    return;
  }
  p.hand.push(draw(s), draw(s));
}
function endTurn(s: any, p: any) {
  if (p.hand.length > p.hp) fail(`Скинь зайві карти: можна тримати ${p.hp}`);
  s.turn = nextAlive(s, p.id).id; beginTurn(s);
}

// ---------- pending reactions
function responderId(s: any): string | null {
  const pd = s.pending; if (!pd) return null;
  if (pd.kind === 'duel') return pd.cur;
  return pd.queue[0] ?? null;
}
function settle(s: any) {
  for (let guard = 0; guard < 200 && s.pending && s.phase === 'play'; guard++) {
    suzy(s);
    const pd = s.pending;
    if (pd.kind !== 'duel') pd.queue = pd.queue.filter((id: string) => !P(s, id).dead);
    const rid = responderId(s);
    if (!rid) { s.pending = null; break; }
    const r = P(s, rid);
    if (pd.kind === 'bang') {
      if (pd.need == null) pd.need = pd.slab ? 2 : 1;
      const barrels = (has(r, 'BARREL') ? 1 : 0) + (is(r, 'JOURDONNAIS') ? 1 : 0);
      if ((pd.barrelsUsed || 0) < barrels) {
        pd.barrelsUsed = (pd.barrelsUsed || 0) + 1;
        const c = check(s, r, is(r, 'JOURDONNAIS') && pd.barrelsUsed > (has(r, 'BARREL') ? 1 : 0) ? 'вбудована Бочка' : 'Бочка', isHeart);
        if (isHeart(c)) { pd.need--; log(s, `${r.name} ухиляється за Бочкою`); if (pd.need <= 0) { nextInQueue(pd); } continue; }
        continue;
      }
      const have = r.hand.filter((c: any) => missNames(r).includes(c.name)).length;
      if (have < pd.need) { hit(s, r, P(s, pd.from)); nextInQueue(pd); continue; }
      return;
    }
    if (pd.kind === 'indians') {
      if (!findAny(r, bangNames(r))) { hit(s, r, P(s, pd.from)); nextInQueue(pd); continue; }
      return;
    }
    if (pd.kind === 'duel') {
      if (r.dead || !findAny(r, bangNames(r))) { if (!r.dead) { log(s, `${r.name} програє дуель`); s.pending = null; hit(s, r, P(s, r.id === pd.a ? pd.b : pd.a)); } else s.pending = null; continue; }
      return;
    }
    if (pd.kind === 'store') {
      if (pd.cards.length === 1) { r.hand.push(pd.cards.pop()); log(s, `${r.name} бере останню карту з Магазину`); nextInQueue(pd); continue; }
      if (!pd.cards.length) { s.pending = null; continue; }
      return;
    }
    if (pd.kind === 'draw' || pd.kind === 'kit') return;
  }
  suzy(s);
  if (!s.pending && s.phase === 'play' && P(s, s.turn).dead) { s.turn = nextAlive(s, s.turn).id; beginTurn(s); settle(s); }
}
function nextInQueue(pd: any) { pd.queue.shift(); pd.barrelsUsed = 0; pd.need = null; }

function respond(s: any, p: any, a: any) {
  const pd = s.pending; if (!pd || responderId(s) !== p.id) fail('Зараз не твоя відповідь');
  const cardId = a.card ?? null;
  if (pd.kind === 'store') {
    const i = pd.cards.findIndex((c: any) => c.id === cardId); if (i < 0) fail('Вибери карту з Магазину');
    const c = pd.cards.splice(i, 1)[0]; p.hand.push(c); log(s, `${p.name} бере з Магазину: ${cname(c)}`);
    nextInQueue(pd); return;
  }
  if (pd.kind === 'kit') {
    const i = pd.cards.findIndex((c: any) => c.id === cardId); if (i < 0) fail('Вибери карту, яку повернути в колоду');
    const back = pd.cards.splice(i, 1)[0]; s.deck.push(back); p.hand.push(...pd.cards);
    log(s, `${p.name} (Розвідник) бере 2 карти з 3`); s.pending = null; return;
  }
  if (pd.kind === 'draw') {
    const ch = a.choice || 'deck';
    if (ch === 'deck') { p.hand.push(draw(s), draw(s)); log(s, `${p.name} бере 2 карти з колоди`); }
    else if (ch === 'discard' && is(p, 'PEDRO') && s.discard.length) { const c = s.discard.pop(); p.hand.push(c, draw(s)); log(s, `${p.name} (Педро) бере з відбою ${cname(c)}`); }
    else if (is(p, 'JESSE')) {
      const t = P(s, ch); if (!t || t.dead || t === p || !t.hand.length) fail('У цього гравця немає карт');
      p.hand.push(t.hand.splice(Math.floor(Math.random() * t.hand.length), 1)[0], draw(s));
      log(s, `${p.name} (Злодій) витягує карту з руки ${t.name}`);
    } else fail('Невідомий вибір');
    s.pending = null; return;
  }
  if (cardId == null) {
    if (pd.kind === 'duel') { log(s, `${p.name} програє дуель`); s.pending = null; hit(s, p, P(s, p.id === pd.a ? pd.b : pd.a)); return; }
    hit(s, p, P(s, pd.from)); nextInQueue(pd); return;
  }
  const names = pd.kind === 'bang' ? missNames(p) : bangNames(p);
  const c = p.hand.find((x: any) => x.id === cardId);
  if (!c || !names.includes(c.name)) fail(pd.kind === 'bang' ? 'Тут потрібна карта Мимо!' : 'Тут потрібна карта Бенг!');
  takeFromHand(p, cardId); s.discard.push(c);
  log(s, `${p.name} відповідає: ${cname(c)}`);
  if (pd.kind === 'duel') { pd.cur = p.id === pd.a ? pd.b : pd.a; return; }
  if (pd.kind === 'bang') { if (pd.need == null) pd.need = pd.slab ? 2 : 1; pd.need--; if (pd.need > 0) return; }
  nextInQueue(pd);
}

// ---------- playing cards
function play(s: any, p: any, a: any) {
  const c = p.hand.find((x: any) => x.id === a.card); if (!c) fail('Такої карти немає на руці');
  const t = a.target ? P(s, a.target) : null;
  const needTarget = () => { if (!t || t.dead || t === p) fail('Вибери живого суперника'); return t; };
  let n = c.name;
  if (n === 'MISSED' && is(p, 'CALAMITY')) n = 'BANG';
  const use = () => { takeFromHand(p, c.id); s.discard.push(c); };

  if (n === 'BANG') {
    const tt = needTarget();
    if (s.bangs >= 1 && !has(p, 'VOLCANIC') && !is(p, 'WILLY')) fail('Бенг! можна лише раз за хід');
    if (distance(s, p, tt) > range(p)) fail(`${tt.name} задалеко: відстань ${distance(s, p, tt)}, дальність ${range(p)}`);
    use(); s.bangs++; log(s, `${p.name} стріляє в ${tt.name}` + (is(p, 'SLAB') ? ' (треба 2 Мимо!)' : ''));
    s.pending = { kind: 'bang', from: p.id, queue: [tt.id], slab: is(p, 'SLAB') };
  } else if (n === 'MISSED') {
    fail('Мимо! грається лише у відповідь на постріл');
  } else if (n === 'BEER') {
    if (alive(s).length <= 2) fail('Коли лишилось двоє, Пиво не діє');
    if (p.hp >= p.max) fail('У тебе вже повне життя');
    use(); p.hp++; log(s, `${p.name} пʼє Пиво (+1 життя)`);
  } else if (n === 'SALOON') {
    use(); alive(s).forEach((q: any) => { q.hp = Math.min(q.max, q.hp + 1); }); log(s, `${p.name}: Салун! Усі +1 життя`);
  } else if (n === 'STAGECOACH' || n === 'WELLSFARGO') {
    use(); const k = n === 'STAGECOACH' ? 2 : 3; for (let i = 0; i < k; i++) p.hand.push(draw(s));
    log(s, `${p.name} грає ${cname(c)} і бере ${k} карти`);
  } else if (n === 'PANIC' || n === 'CATBALOU') {
    const tt = needTarget();
    if (n === 'PANIC' && distance(s, p, tt) > 1) fail(`Паніка! працює лише на відстані 1 (до ${tt.name}: ${distance(s, p, tt)})`);
    let got: any;
    if (a.targetCard === 'hand' || a.targetCard == null) {
      if (!tt.hand.length) fail(`У ${tt.name} немає карт на руці`);
      got = tt.hand.splice(Math.floor(Math.random() * tt.hand.length), 1)[0];
    } else {
      const i = tt.table.findIndex((x: any) => x.id === a.targetCard); if (i < 0) fail('Вибери карту на столі цілі');
      got = tt.table.splice(i, 1)[0];
    }
    use();
    if (n === 'PANIC') { p.hand.push(got); log(s, `${p.name} грає Паніку! і забирає карту в ${tt.name}`); }
    else { s.discard.push(got); log(s, `${p.name} грає Кет Балу: ${tt.name} скидає ${cname(got)}`); }
  } else if (n === 'GATLING' || n === 'INDIANS') {
    use(); log(s, `${p.name} грає ${cname(c)}`);
    s.pending = { kind: n === 'GATLING' ? 'bang' : 'indians', from: p.id, queue: othersFrom(s, p.id) };
  } else if (n === 'DUEL') {
    const tt = needTarget(); use(); log(s, `${p.name} викликає ${tt.name} на дуель`);
    s.pending = { kind: 'duel', a: p.id, b: tt.id, cur: tt.id, from: p.id };
  } else if (n === 'STORE') {
    use(); const cards = alive(s).map(() => draw(s));
    log(s, `${p.name} відкриває Магазин`);
    s.pending = { kind: 'store', from: p.id, cards, queue: [p.id, ...othersFrom(s, p.id)] };
  } else if (n === 'JAIL') {
    const tt = needTarget();
    if (tt.role === 'S') fail('Шерифа не можна посадити у вʼязницю');
    if (has(tt, 'JAIL')) fail(`${tt.name} вже у вʼязниці`);
    takeFromHand(p, c.id); tt.table.push(c); log(s, `${p.name} садить ${tt.name} у вʼязницю`);
  } else if (BLUE.has(n)) {
    if (WEAPONS[n]) {
      const old = p.table.find((x: any) => WEAPONS[x.name]);
      if (old) { p.table = p.table.filter((x: any) => x !== old); s.discard.push(old); }
    } else if (has(p, n)) fail(`${cname(c)} у тебе вже лежить`);
    takeFromHand(p, c.id); p.table.push(c); log(s, `${p.name} кладе на стіл: ${cname(c)}`);
  } else fail('Невідома карта');
}

function sidHeal(s: any, p: any, ids: number[] | undefined) {
  if (!is(p, 'SID')) fail('Це здібність Живучого Сіда');
  if (p.hp >= p.max) fail('У тебе вже повне життя');
  if (p.hand.length < 2) fail('Потрібно 2 карти на руці');
  const cards = ids && ids.length === 2 && ids[0] !== ids[1] ? ids.map((id) => p.hand.find((c: any) => c.id === id)) : cheapest(p, 2);
  if (cards.some((c: any) => !c)) fail('Такої карти немає на руці');
  for (const c of cards) { takeFromHand(p, c.id); s.discard.push(c); }
  p.hp++; log(s, `${p.name} (Сід) скидає 2 карти: +1 життя`);
}

// ---------- entry point for player actions
export function act(s: any, pid: string, a: any) {
  const p = P(s, pid); if (!p) fail('Ти не в цій грі');
  if (a.type === 'choose') { choose(s, p, a.char); return; }
  if (s.phase !== 'play') fail('Гра не йде');
  if (p.dead) fail('Ти вибув з гри');
  if (a.type === 'sid') { sidHeal(s, p, a.cards); settle(s); return; }
  if (a.type === 'respond') { respond(s, p, a); settle(s); return; }
  if (s.pending) fail('Зачекай відповіді інших гравців');
  if (s.turn !== pid) fail('Зараз не твій хід');
  if (a.type === 'play') play(s, p, a);
  else if (a.type === 'discard') { const c = takeFromHand(p, a.card); s.discard.push(c); log(s, `${p.name} скидає ${cname(c)}`); }
  else if (a.type === 'end') endTurn(s, p);
  else fail('Невідома дія');
  settle(s);
}

// ---------- what one player is allowed to see
export function view(s: any, pid: string) {
  const over = s.phase === 'over';
  const pd = s.pending;
  const me = P(s, pid);
  const rid = responderId(s);
  const counts: Record<string, number> = {};
  for (const r of (s.roleSet || '')) counts[r] = (counts[r] || 0) + 1;
  const charInfo = (id: string | null) => id ? { id, ...CHARS[id] } : null;
  return {
    code: s.code, phase: s.phase, hostId: s.hostId, me: pid, turn: s.turn, winner: s.winner,
    deckCount: s.deck.length, discardTop: s.discard[s.discard.length - 1] || null,
    log: s.log.slice(-25),
    roles: Object.entries(counts).map(([r, n]) => ({ role: r, count: n, alive: s.players.filter((p: any) => p.role === r && !p.dead).length })),
    pending: pd ? {
      kind: pd.kind, from: pd.from, responder: rid, a: pd.a, b: pd.b,
      need: pd.kind === 'bang' ? (pd.need ?? (pd.slab ? 2 : 1)) : undefined,
      cards: pd.kind === 'store' || (pd.kind === 'kit' && rid === pid) ? pd.cards : undefined,
    } : null,
    charOptions: s.phase === 'choose' && me && !me.char ? me.charOptions.map(charInfo) : [],
    chosenCount: s.players.filter((p: any) => p.char).length,
    players: s.players.map((p: any) => ({
      id: p.id, name: p.name, hp: p.hp, max: p.max, dead: p.dead, handCount: p.hand.length, table: p.table,
      role: (p.id === pid || p.dead || over || p.role === 'S') ? p.role : null,
      char: s.phase === 'choose' && p.id !== pid ? null : charInfo(p.char),
      range: range(p),
      distance: s.phase === 'play' && me && !me.dead && !p.dead && p.id !== pid ? distance(s, me, p) : null,
    })),
    hand: (me || { hand: [] }).hand,
  };
}
