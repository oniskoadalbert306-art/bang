// Bang! rules engine (base game, no characters yet). Pure functions over a JSON state.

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
  const state: any = { code, phase: 'lobby', hostId: host.id, players: [host], deck: [], discard: [], turn: null, bangs: 0, pending: null, log: [], winner: null };
  return { state, player: host };
}
function mkPlayer(name: string) {
  const n = String(name || '').trim().slice(0, 16);
  if (!n) fail('Введи імʼя');
  return { id: token().slice(0, 8), token: token(), name: n, role: null, hp: 0, max: 0, hand: [], table: [], dead: false };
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

export function start(s: any, pid: string) {
  if (s.phase === 'play') fail('Гра вже йде');
  if (pid !== s.hostId) fail('Почати може тільки той, хто створив кімнату');
  const n = s.players.length;
  if (n < 2) fail('Потрібно хоча б 2 гравці (для справжньої гри 4+)');
  const roles = shuffle(ROLES[n].split(''));
  s.deck = buildDeck(); s.discard = []; s.log = []; s.winner = null; s.pending = null;
  s.players.forEach((p: any, i: number) => {
    p.role = roles[i]; p.max = p.role === 'S' ? 5 : 4; p.hp = p.max; p.hand = []; p.table = []; p.dead = false;
  });
  s.players.forEach((p: any) => { for (let k = 0; k < p.hp; k++) p.hand.push(draw(s)); });
  s.phase = 'play';
  const sh = s.players.find((p: any) => p.role === 'S');
  log(s, `Гра почалась! Шериф — ${sh.name}`);
  s.turn = sh.id;
  beginTurn(s);
}

// ---------- helpers
function log(s: any, m: string) { s.log.push(m); if (s.log.length > 60) s.log.splice(0, s.log.length - 60); }
const P = (s: any, id: string) => s.players.find((p: any) => p.id === id);
const alive = (s: any) => s.players.filter((p: any) => !p.dead);
const cname = (c: any) => NAMES[c.name];
function draw(s: any) {
  if (!s.deck.length) {
    const top = s.discard.pop();
    s.deck = shuffle(s.discard); s.discard = top ? [top] : [];
    if (!s.deck.length) s.deck = buildDeck();
  }
  return s.deck.pop();
}
function check(s: any, p: any, why: string) {
  const c = draw(s); s.discard.push(c);
  log(s, `${p.name}: перевірка (${why}) — ${cname(c)} ${c.suit}${rankStr(c.rank)}`);
  return c;
}
export function rankStr(r: number) { return ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' } as any)[r] || String(r); }
function takeFromHand(p: any, cardId: number) {
  const i = p.hand.findIndex((c: any) => c.id === cardId); if (i < 0) fail('Такої карти немає на руці');
  return p.hand.splice(i, 1)[0];
}
const has = (p: any, name: string) => p.table.some((c: any) => c.name === name);
const handHas = (p: any, name: string) => p.hand.some((c: any) => c.name === name);
export function range(p: any) { const w = p.table.find((c: any) => WEAPONS[c.name]); return w ? WEAPONS[w.name] : 1; }
export function distance(s: any, a: any, b: any) {
  const ring = alive(s); const i = ring.indexOf(a), j = ring.indexOf(b);
  let d = Math.abs(i - j); d = Math.min(d, ring.length - d);
  if (has(b, 'MUSTANG')) d++; if (has(a, 'SCOPE')) d--;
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

// ---------- damage, death, victory
function hit(s: any, t: any, killer: any, n = 1) {
  t.hp -= n; log(s, `${t.name} втрачає ${n} ${n === 1 ? 'життя' : 'життя'}`);
  while (t.hp <= 0 && alive(s).length > 2 && handHas(t, 'BEER')) {
    const b = t.hand.find((c: any) => c.name === 'BEER'); takeFromHand(t, b.id); s.discard.push(b); t.hp++;
    log(s, `${t.name} рятується Пивом`);
  }
  if (t.hp <= 0) die(s, t, killer);
}
function die(s: any, t: any, killer: any) {
  t.dead = true; t.hp = 0;
  log(s, `☠ ${t.name} вибуває. Роль: ${ROLE_NAMES[t.role]}`);
  s.discard.push(...t.hand, ...t.table); t.hand = []; t.table = [];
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
      const c = check(s, p, 'Динаміт');
      p.table = p.table.filter((x: any) => x !== dyn);
      if (c.suit === '♠' && c.rank >= 2 && c.rank <= 9) {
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
      const c = check(s, p, 'Вʼязниця');
      p.table = p.table.filter((x: any) => x !== jail); s.discard.push(jail);
      if (c.suit !== '♥') { log(s, `${p.name} лишається у вʼязниці й пропускає хід`); s.turn = nextAlive(s, p.id).id; continue; }
      log(s, `${p.name} виходить з вʼязниці`);
    }
    p.hand.push(draw(s), draw(s)); s.bangs = 0;
    return;
  }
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
  // resolve automatic steps until a human decision is needed
  for (let guard = 0; guard < 100 && s.pending && s.phase === 'play'; guard++) {
    const pd = s.pending;
    if (pd.kind !== 'duel') pd.queue = pd.queue.filter((id: string) => !P(s, id).dead);
    const rid = responderId(s);
    if (!rid) { s.pending = null; break; }
    const r = P(s, rid);
    if (pd.kind === 'bang') {
      if (has(r, 'BARREL') && !pd.barrelTried) {
        pd.barrelTried = true;
        const c = check(s, r, 'Бочка');
        if (c.suit === '♥') { log(s, `${r.name} ховається за Бочкою — мимо!`); nextInQueue(pd); continue; }
      }
      if (!handHas(r, 'MISSED')) { hit(s, r, P(s, pd.from)); nextInQueue(pd); continue; }
      return;
    }
    if (pd.kind === 'indians') {
      if (!handHas(r, 'BANG')) { hit(s, r, P(s, pd.from)); nextInQueue(pd); continue; }
      return;
    }
    if (pd.kind === 'duel') {
      if (r.dead || !handHas(r, 'BANG')) { if (!r.dead) { log(s, `${r.name} програє дуель`); hit(s, r, P(s, r.id === pd.a ? pd.b : pd.a)); } s.pending = null; continue; }
      return;
    }
    if (pd.kind === 'store') {
      if (pd.cards.length === 1) { r.hand.push(pd.cards.pop()); log(s, `${r.name} бере останню карту з Магазину`); nextInQueue(pd); continue; }
      if (!pd.cards.length) { s.pending = null; continue; }
      return;
    }
  }
  if (!s.pending && s.phase === 'play' && P(s, s.turn).dead) { s.turn = nextAlive(s, s.turn).id; beginTurn(s); }
}
function nextInQueue(pd: any) { pd.queue.shift(); pd.barrelTried = false; }

function respond(s: any, p: any, cardId: number | null) {
  const pd = s.pending; if (!pd || responderId(s) !== p.id) fail('Зараз не твоя відповідь');
  if (pd.kind === 'store') {
    const i = pd.cards.findIndex((c: any) => c.id === cardId); if (i < 0) fail('Вибери карту з Магазину');
    const c = pd.cards.splice(i, 1)[0]; p.hand.push(c); log(s, `${p.name} бере з Магазину: ${cname(c)}`);
    nextInQueue(pd); return;
  }
  const need = pd.kind === 'bang' ? 'MISSED' : 'BANG';
  if (cardId == null) {
    if (pd.kind === 'duel') { log(s, `${p.name} програє дуель`); s.pending = null; hit(s, p, P(s, p.id === pd.a ? pd.b : pd.a)); return; }
    hit(s, p, P(s, pd.from)); nextInQueue(pd); return;
  }
  const c = p.hand.find((x: any) => x.id === cardId);
  if (!c || c.name !== need) fail(`Тут потрібна карта ${NAMES[need]}`);
  takeFromHand(p, cardId); s.discard.push(c);
  log(s, `${p.name} відповідає: ${cname(c)}`);
  if (pd.kind === 'duel') pd.cur = p.id === pd.a ? pd.b : pd.a; else nextInQueue(pd);
}

// ---------- playing cards
function play(s: any, p: any, a: any) {
  const c = p.hand.find((x: any) => x.id === a.card); if (!c) fail('Такої карти немає на руці');
  const t = a.target ? P(s, a.target) : null;
  const needTarget = () => { if (!t || t.dead || t === p) fail('Вибери живого суперника'); return t; };
  const n = c.name;
  const use = () => { takeFromHand(p, c.id); s.discard.push(c); };

  if (n === 'BANG') {
    const tt = needTarget();
    if (s.bangs >= 1 && !has(p, 'VOLCANIC')) fail('Бенг! можна лише раз за хід');
    if (distance(s, p, tt) > range(p)) fail(`${tt.name} задалеко: відстань ${distance(s, p, tt)}, дальність ${range(p)}`);
    use(); s.bangs++; log(s, `${p.name} стріляє в ${tt.name}`);
    s.pending = { kind: 'bang', from: p.id, queue: [tt.id] };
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

// ---------- entry point for player actions
export function act(s: any, pid: string, a: any) {
  if (s.phase !== 'play') fail('Гра не йде');
  const p = P(s, pid); if (!p || p.dead) fail('Ти вибув з гри');
  if (a.type === 'respond') { respond(s, p, a.card ?? null); settle(s); return; }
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
  return {
    code: s.code, phase: s.phase, hostId: s.hostId, me: pid, turn: s.turn, winner: s.winner,
    deckCount: s.deck.length, discardTop: s.discard[s.discard.length - 1] || null,
    log: s.log.slice(-25),
    pending: pd ? { kind: pd.kind, from: pd.from, responder: responderId(s), cards: pd.kind === 'store' ? pd.cards : undefined, a: pd.a, b: pd.b } : null,
    players: s.players.map((p: any) => ({
      id: p.id, name: p.name, hp: p.hp, max: p.max, dead: p.dead, handCount: p.hand.length, table: p.table,
      role: (p.id === pid || p.dead || over || p.role === 'S') ? p.role : null,
      range: range(p),
      distance: (() => { const me = P(s, pid); return s.phase === 'play' && me && !me.dead && !p.dead && p.id !== pid ? distance(s, me, p) : null; })(),
    })),
    hand: (P(s, pid) || { hand: [] }).hand,
  };
}
