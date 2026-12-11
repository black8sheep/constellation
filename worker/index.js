// Constellation live duel rooms and nightly score curve.
// Static files are served straight from the assets; only /api/room/<CODE> and /api/scores/<DATE> reach this script.
// Each room is one Durable Object: two players connect over WebSockets, the room keeps who joined,
// when the night starts, every finished constellation and the one in progress, and sends the whole state to both players on each change.

const CODE = /^\/api\/room\/([A-HJ-NP-Z2-9]{6})$/;
const clean = s => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16);
const pid = s => String(s || '').replace(/[^a-z0-9]/g, '').slice(0, 12);
const NIGHT = 5;                   // constellations per night
const COUNTDOWN = 3500;            // ms between both pressing ready and the first constellation
const KEEP = 2 * 24 * 3600 * 1000; // rooms clear themselves after two days
const int = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;

export class Room {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }

  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    const url = new URL(req.url);
    const id = pid(url.searchParams.get('id')), name = clean(url.searchParams.get('n')), night = url.searchParams.get('d') || '';
    if (!id) return new Response('Missing player', { status: 400 });

    let room = await this.ctx.storage.get('room');
    const pair = new WebSocketPair(), [client, server] = Object.values(pair);
    if (!room) {
      if (!/^\d{4}-\d\d-\d\d$/.test(night)) return new Response('No such room', { status: 404 });
      room = { night, host: id, start: 0, players: {}, made: Date.now() };
      await this.ctx.storage.setAlarm(Date.now() + KEEP);
    }
    if (!room.players[id]) {
      if (Object.keys(room.players).length >= 2 || room.start) {
        // full, or already under way: tell this visitor and hang up
        this.ctx.acceptWebSocket(server, ['x']);
        server.send(JSON.stringify({ t: 'full', night: room.night }));
        server.close(4001, 'full');
        return new Response(null, { status: 101, webSocket: client });
      }
      room.players[id] = { n: name, r: [], c: null, at: Date.now() };
    } else if (name) room.players[id].n = name;
    await this.ctx.storage.put('room', room);
    this.ctx.acceptWebSocket(server, [id]);
    this.send(room);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (m.t === 'ping') { ws.send('{"t":"pong"}'); return; }
    const [id] = this.ctx.getTags(ws);
    const room = await this.ctx.storage.get('room');
    if (!room || !room.players[id]) return;
    const me = room.players[id];
    if (m.t === 'ready') {
      // both players press ready: the night begins for both once the second one does
      if (room.start) return;
      me.ready = m.on !== false;
      const ps = Object.values(room.players);
      if (ps.length === 2 && ps.every(p => p.ready)) room.start = Date.now() + COUNTDOWN;
    } else if (m.t === 'lit') {
      // a star lit in the constellation being played: the friend sees it live
      if (!room.start || m.i !== me.r.length || !int(m.m, 0, 255)) return;
      me.c = [m.i, m.m];
    } else if (m.t === 'ans') {
      // a finished constellation: [stars lit as a bit mask, tenths of a second used, number of stars]
      if (!room.start || m.i !== me.r.length || me.r.length >= NIGHT) return;
      if (!int(m.m, 0, 255) || !int(m.s, 0, 1200) || !int(m.n, 3, 8)) return;
      me.r.push([m.m, m.s, m.n]);
      me.c = null;
    } else if (m.t === 'name') {
      me.n = clean(m.n);
    } else return;
    await this.ctx.storage.put('room', room);
    this.send(room);
  }

  async webSocketClose(ws) {
    try { ws.close(1000, 'bye'); } catch (e) {}
    const room = await this.ctx.storage.get('room');
    if (room) this.send(room, ws);
  }
  async webSocketError(ws) { return this.webSocketClose(ws); }

  // every socket gets the room as seen by its own player: no ids go out, only "you" and "host" flags
  send(room, gone) {
    const socks = this.ctx.getWebSockets().filter(w => w !== gone && w.readyState === 1);
    const on = new Set(socks.map(w => this.ctx.getTags(w)[0]));
    for (const w of socks) {
      const me = this.ctx.getTags(w)[0];
      if (!room.players[me]) continue;
      const players = Object.entries(room.players).sort((a, b) => a[1].at - b[1].at)
        .map(([i, p]) => ({ n: p.n, r: p.r, c: p.c || null, on: on.has(i), ready: !!p.ready, you: i === me, host: i === room.host }));
      try { w.send(JSON.stringify({ t: 'state', now: Date.now(), night: room.night, start: room.start, players })); } catch (e) {}
    }
  }

  async alarm() { await this.ctx.storage.deleteAll(); }
}

// Nightly scores for the percentile curve. One Durable Object per night keeps a histogram of total points
// (one slot per point, 0 to 500) and the id of everyone counted, so each player counts once: their first finished night.
const SCORES = /^\/api\/scores\/(\d{4}-\d\d-\d\d)$/;
const MAXPTS = 500;
const KEEP_SCORES = 60 * 24 * 3600 * 1000;
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export class Day {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }

  async fetch(req) {
    let h = await this.ctx.storage.get('h');
    if (req.method === 'POST') {
      let b; try { b = await req.json(); } catch (e) { return json({ error: 'bad body' }, 400); }
      const id = pid(b && b.id), s = Math.round(Number(b && b.s));
      if (!id || !Number.isFinite(s) || s < 0 || s > MAXPTS) return json({ error: 'bad score' }, 400);
      const key = 'p:' + id;
      if ((await this.ctx.storage.get(key)) === undefined) {
        if (!h) { h = new Array(MAXPTS + 1).fill(0); await this.ctx.storage.setAlarm(Date.now() + KEEP_SCORES); }
        h[s]++;
        // which link brought this player (first tag they arrived with); capped at 50 tags a night
        const r = String((b && b.r) || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 20) || 'direct';
        const refs = (await this.ctx.storage.get('refs')) || {};
        if (refs[r] !== undefined || Object.keys(refs).length < 50) refs[r] = (refs[r] || 0) + 1;
        await this.ctx.storage.put({ h, refs, [key]: s });
      }
    } else if (req.method !== 'GET') return json({ error: 'method' }, 405);
    h = h || [];
    const refs = (await this.ctx.storage.get('refs')) || {};
    return json({ n: h.reduce((a, c) => a + c, 0), h, refs });
  }

  async alarm() { await this.ctx.storage.deleteAll(); }
}

// a score can only go into tonight's (or a neighbouring night's, across time zones) histogram
const nearToday = d => Math.abs(new Date(d + 'T12:00:00Z') - Date.now()) < 2 * 24 * 3600 * 1000;

import BANK_TXT from '../build/bank.txt';

// The page gets the bank without constellations dated after tonight anywhere on Earth (UTC-12 to UTC+14 spans yesterday to
// tomorrow in UTC), so no one can read the coming week's constellations in the page source. The game's own nightly pick
// only ever uses undated constellations and those dated on or before the night it shows, so its picks are unchanged.
const BANK_TAG = '<script type="text/plain" id="bank">';
function bankUpTo(last) {
  const lines = BANK_TXT.split('\n'), out = []; let block = [], date = '';
  const flush = () => { if (!date || date <= last) out.push(...block); block = []; date = ''; };
  for (const line of lines) {
    if (/^\s*C\s*:/i.test(line)) flush();
    const m = line.match(/^\s*DATE\s*:\s*(\d{4}-\d\d-\d\d)/i); if (m) date = m[1];
    block.push(line);
  }
  flush(); return out.join('\n');
}
async function page(req, env) {
  const url = new URL(req.url), res = await env.ASSETS.fetch(new Request(new URL('/', url), req));
  if (!res.ok || !(res.headers.get('content-type') || '').includes('text/html')) return res;
  const html = await res.text(), a = html.indexOf(BANK_TAG);
  if (a < 0) return new Response(html, res);
  const b = html.indexOf('</script>', a), last = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  const out = html.slice(0, a + BANK_TAG.length) + '\n' + bankUpTo(last) + '\n' + html.slice(b);
  const h = new Headers(res.headers); h.set('cache-control', 'no-store'); h.delete('etag'); h.delete('content-length');
  return new Response(out, { status: 200, headers: h });
}

export default {
  async fetch(req, env) {
    const m = new URL(req.url).pathname.match(CODE);
    if (m) return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
    const sc = new URL(req.url).pathname.match(SCORES);
    if (sc) {
      if (req.method === 'POST' && !nearToday(sc[1])) return json({ error: 'not tonight' }, 400);
      return env.DAYS.get(env.DAYS.idFromName(sc[1])).fetch(req);
    }
    const path = new URL(req.url).pathname;
    if ((path === '/' || path === '/index.html') && (req.method === 'GET' || req.method === 'HEAD')) return page(req, env);
    return env.ASSETS.fetch(req);
  }
};
