import { createClient } from 'npm:@supabase/supabase-js@2';
import { newRoom, join, leave, start, act, view, GameError } from './engine.ts';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

async function load(code: string) {
  const { data: room } = await db.from('bang_rooms').select('version').eq('code', code).maybeSingle();
  if (!room) throw new GameError('Кімнату не знайдено. Перевір код');
  const { data: st } = await db.from('bang_state').select('state').eq('code', code).single();
  return { state: st!.state, version: room.version };
}
async function save(code: string, version: number, state: any) {
  const { data, error } = await db.rpc('bang_save', { p_code: code, p_version: version, p_state: state, p_status: state.phase });
  if (error) throw error;
  return data === true;
}
function newCode() {
  const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  return Array.from({ length: 4 }, () => L[Math.floor(Math.random() * L.length)]).join('');
}
const byToken = (s: any, t: string) => s.players.find((p: any) => p.token === t);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const body = await req.json();
    const { action } = body;
    const code = String(body.code || '').toUpperCase().trim();

    if (action === 'create') {
      for (let i = 0; i < 10; i++) {
        const c = newCode();
        const { state, player } = newRoom(c, body.name);
        const { error } = await db.from('bang_rooms').insert({ code: c });
        if (error) continue;
        await db.from('bang_state').insert({ code: c, state });
        return json({ code: c, token: player.token, view: view(state, player.id) });
      }
      throw new Error('Не вдалося створити кімнату');
    }

    for (let attempt = 0; attempt < 5; attempt++) {
      const { state, version } = await load(code);
      if (action === 'join') {
        const p = join(state, body.name);
        if (!(await save(code, version, state))) continue;
        return json({ code, token: p.token, view: view(state, p.id) });
      }
      const me = byToken(state, String(body.token || ''));
      if (!me) throw new GameError('Ти не в цій кімнаті');
      if (action === 'view') return json({ view: view(state, me.id) });
      if (action === 'start') start(state, me.id);
      else if (action === 'leave') leave(state, me.id);
      else if (action === 'act') act(state, me.id, body.move || {});
      else throw new GameError('Невідома дія');
      if (!(await save(code, version, state))) continue;
      return json({ view: view(state, me.id) });
    }
    return json({ error: 'Стіл зайнятий, спробуй ще раз' }, 409);
  } catch (e) {
    if (e instanceof GameError) return json({ error: e.message }, 400);
    console.error(e);
    return json({ error: 'Помилка сервера' }, 500);
  }
});
