// Constellation live duel rooms and nightly score curve.
// Static files are served straight from the assets; /api/room/<CODE>, /api/scores/<DATE> and the page itself (/) reach this script.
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
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env;
    // keep-alive pings are answered without waking the room
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}'));
  }

  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    const url = new URL(req.url);
    const id = pid(url.searchParams.get('id')), name = clean(url.searchParams.get('n')), night = url.searchParams.get('d') || '';
    if (!id) return new Response('Missing player', { status: 400 });

    let room = await this.ctx.storage.get('room');
    const pair = new WebSocketPair(), [client, server] = Object.values(pair);
    if (!room) {
      if (!okDay(night)) return new Response('No such room', { status: 404 });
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

// Nightly scores for the ranking. One Durable Object per night keeps a histogram of total points
// (one slot per point, 0 to 500) and the id of everyone counted, so each player counts once: their first finished night.
const SCORES = /^\/api\/scores\/(\d{4}-\d\d-\d\d)$/;
// one earlier night's constellations, for its review in the Star chart (the page itself holds only tonight's)
const NIGHTQ = /^\/api\/night\/(\d{4}-\d\d-\d\d)$/;
const MAXPTS = 500;
const KEEP_SCORES = 60 * 24 * 3600 * 1000;
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

import { learnRoute } from './learn.js';
import { DUEL, duelStore } from './duel.js';
import { sharedNight, shareTags, isGroup, groupTags } from './share.js';
import { cardRoute, cardImage } from './card.js';
import { Seen, dayInternal, countReturning, returningFields } from './returning.js';
export { Seen };

export class Day {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }

  async fetch(req) {
    const { pathname: path, searchParams: q } = new URL(req.url);
    if (path.startsWith('/card/')) return cardImage(req, this.env, figuresOf, strHash);
    if (DUEL.test(path)) return duelStore(this.ctx.storage, path, req);
    if (!path.startsWith('/api/')) return dayInternal(this.ctx.storage, path, req); // only other Durable Objects reach these
    const night = (path.match(SCORES) || [])[1];
    let h, me, mine, at = q.has('s') ? Number(q.get('s')) : NaN; // at: the score of the player who asks
    if (req.method === 'POST') {
      let b; try { b = await req.json(); } catch (e) { return json({ error: 'bad body' }, 400); }
      h = await this.ctx.storage.get('h'); // read after the body has arrived: two players finishing together must not overwrite each other's count
      const id = pid(b && b.id), s = Math.round(Number(b && b.s));
      if (!id || !Number.isFinite(s) || s < 0 || s > MAXPTS) return json({ error: 'bad score' }, 400);
      const key = 'p:' + id; at = s; mine = b.a;
      me = await this.ctx.storage.get(key);
      if (me === undefined) {
        me = s;
        if (!h) { h = new Array(MAXPTS + 1).fill(0); await this.ctx.storage.setAlarm(Date.now() + KEEP_SCORES); }
        h[s]++;
        // which link brought this player (first tag they arrived with); capped at 50 tags a night
        const r = String((b && b.r) || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 20) || 'direct';
        const refs = (await this.ctx.storage.get('refs')) || {};
        if (refs[r] !== undefined || Object.keys(refs).length < 50) refs[r] = (refs[r] || 0) + 1;
        await this.ctx.storage.put({ h, refs, [key]: s });
        if (night) await countReturning(this.env, this.ctx.storage, id, night);
      }
      // a signed-in player who shows their name sends their public tag (worker/account.js of Black Sheep turns it into a name)
      if (/^[0-9a-f]{32}$/.test(b.a)) await this.ctx.storage.put('a:' + id, { r: b.a, s: me });
    } else if (req.method !== 'GET') return json({ error: 'method' }, 405);
    else h = await this.ctx.storage.get('h');
    h = h || [];
    // who: the players of this night who show their name (never the asker), by their public tag: the best few and those closest to score `at`
    let who = [...(await this.ctx.storage.list({ prefix: 'a:' })).values()].filter((x, i, l) => x.r !== mine && l.findIndex(y => y.r === x.r) === i).sort((a, b) => b.s - a.s);
    if (at >= 0) who = [...who.slice(0, 5), ...who.slice(5).sort((a, b) => Math.abs(a.s - at) - Math.abs(b.s - at))];
    who = who.slice(0, 100).map(x => ({ s: x.s, a: x.r }));
    const refs = (await this.ctx.storage.get('refs')) || {};
    const n = h.reduce((a, c) => a + c, 0);
    // new vs returning players (counted since the first kept night, see worker/returning.js)
    // me: the score this player is counted with tonight (their first), so the page can leave it out of "everyone else"
    return json({ n, h, refs, me, who, ...(await returningFields(this.env, this.ctx.storage, n)) });
  }

  async alarm() { await this.ctx.storage.deleteAll(); }
}

// players leave here with a name only where they chose to show it; tags never leave the servers
async function named(res, names) {
  const o = await res.json(), tags = (o.who || []).map(x => x.a); let n = {};
  if (tags.length) try { n = (await (await names('/api/names?r=' + tags.join(','))).json()).names || {}; } catch (e) {}
  if (o.who) o.who = o.who.filter(x => n[x.a]).map(x => ({ s: x.s, n: n[x.a] }));
  return json(o, res.status);
}

// a score can only go into tonight's (or a neighbouring night's, across time zones) histogram
const nearToday = d => Math.abs(new Date(d + 'T12:00:00Z') - Date.now()) < 2 * 24 * 3600 * 1000;

import BANK_TXT from '../build/bank.txt';

// The page gets only the nights it may show: tonight anywhere on Earth (UTC-12 to UTC+14 spans yesterday to tomorrow in
// UTC), plus an earlier night the link asks for (a past sky, a duel challenge or a live room). Each night's 5 constellations
// are written with that night's DATE, so the game's own pickNight gives the same 5 it would from the full bank, and no one can
// read upcoming nights in the page source. The parse and pick below are the game's (build/game.js parseBank / pickNight).
const BANK_TAG = '<script type="text/plain" id="bank">';
const LAUNCH = '2026-12-03';
function parseBank(txt) {
  const out = []; let cur = null;
  for (const raw of txt.split('\n')) {
    const line = raw.trim(); if (!line || line[0] === '#') continue;
    const m = line.match(/^(C|AKA|FOCUS|MNEMONIC|HINT|PEARL|DATE|SKY|TOPIC)\s*:\s*(.*)$/i);
    if (m) { const k = m[1].toUpperCase(); if (k === 'C') { cur = { c: m[2], date: '', n: 0, lines: [line] }; out.push(cur); } else if (cur) { if (k === 'DATE') cur.date = m[2]; else cur.lines.push(line); } continue; }
    if (!cur) continue;
    if (line[0] === '*') { const [n] = line.slice(1).split('|').map(x => (x || '').trim()); if (n) cur.n++; cur.lines.push(line); }
    else if (line[0] === '~') cur.lines.push(line);
  }
  return out.filter(c => c.c && c.n >= 3 && c.n <= 8);
}
const BANK = parseBank(BANK_TXT);
const dayNum = d => Math.max(1, Math.round((new Date(d + 'T12:00') - new Date(LAUNCH + 'T12:00')) / 864e5) + 1);
const strHash = s => { let x = 2166136261; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619); return x >>> 0; };
// the bank in rotation order, sorted once
const ORDER = BANK.map(c => [strHash(c.c), c]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
const SIZE = c => c.n <= 3 ? 0 : c.n === 4 ? 1 : c.n === 5 ? 2 : c.n === 6 ? 3 : 4, NSIZE = 5;
// Before ROT_FROM the old day-number rotation (past nights replay unchanged); from then on each open slot takes, of its size,
// the constellation shown longest ago. Must give exactly what build/game.js pickNight gives.
const ROT_FROM = '2026-12-20';
const addDay = (d, k) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + k); return t.toISOString().slice(0, 10); };
function fillNight(day, choose) {
  const slot = new Array(NSIZE).fill(null), extra = [];
  BANK.filter(c => c.date === day).forEach(c => { const z = SIZE(c); if (!slot[z]) slot[z] = c; else extra.push(c); });
  const used = new Set(slot.filter(Boolean)), pools = [];
  const from = z => { const pl = pools[z] || (pools[z] = ORDER.filter(c => SIZE(c) === z && (!c.date || c.date < day))); if (!pl.length) return null; const c = choose(pl, used); if (c) used.add(c); return c || null; };
  for (let z = 0; z < NSIZE; z++) if (!slot[z]) slot[z] = extra.shift() || from(z);
  for (let z = 0; z < NSIZE; z++) if (!slot[z]) for (const d of [1, -1, 2, -2, 3, -3, 4, -4]) { const y = z + d; if (y >= 0 && y < NSIZE) { const c = from(y); if (c) { slot[z] = c; break; } } }
  return slot.filter(Boolean).slice(0, 5);
}
const oldPick = day => fillNight(day, (pl, used) => { const st = (dayNum(day) - 1) % pl.length; for (let i = 0; i < pl.length; i++) { const c = pl[(st + i) % pl.length]; if (!used.has(c)) return c; } return null; });
const lru = (pl, used, last) => { let best = null, bt = '~'; for (const c of pl) { if (used.has(c)) continue; const t = last.get(c) || ''; if (t < bt) { best = c; bt = t; } } return best; };
// Nights from launch on are worked out once, in order, and kept; later requests only add the nights still missing
const PICKS = new Map(), SHOWN = new Map(); // SHOWN: the night each constellation was last shown
let UPTO = LAUNCH;
function pickNight(day) {
  while (UPTO <= day) {
    const d = UPTO, n = d < ROT_FROM ? oldPick(d) : fillNight(d, (pl, used) => lru(pl, used, SHOWN));
    n.forEach(c => SHOWN.set(c, d));
    PICKS.set(d, n.sort((a, b) => a.n - b.n || strHash(a.c) - strHash(b.c)));
    UPTO = addDay(d, 1);
  }
  return PICKS.get(day) || [];
}
const isoDay = t => new Date(t).toISOString().slice(0, 10);
const DAY_RE = /^\d{4}-\d\d-\d\d$/;
// a real calendar date, so a link with 2026-11-99 in it can't break the page
const okDay = d => { if (typeof d !== 'string' || !DAY_RE.test(d)) return false; const t = Date.parse(d + 'T12:00:00Z'); return !isNaN(t) && isoDay(t) === d; };
function nightsFor(url) {
  const now = Date.now(), last = isoDay(now + 864e5), set = new Set([isoDay(now - 864e5), isoDay(now), last]);
  const s = sharedNight(url.searchParams), d = s ? s.d : url.searchParams.get('d') || '';
  if (okDay(d) && d >= LAUNCH && d <= last) set.add(d);
  return [...set].sort();
}
// a night's constellations as the picture maker needs them (worker/card.js)
const figuresOf = n => pickNight(addDay(LAUNCH, n - 1)).map(c => ({ c: c.c, n: c.n, sky: (c.lines.find(l => /^SKY\s*:/i.test(l)) || '').replace(/^SKY\s*:\s*/i, '') }));
const NIGHTS = new Map(); // a night's text never changes while this version runs, so it is written once
function nightText(n) {
  let t = NIGHTS.get(n);
  if (t === undefined) { t = pickNight(n).map(c => [c.lines[0], 'DATE: ' + n, ...c.lines.slice(1)].join('\n')).join('\n\n'); NIGHTS.set(n, t); }
  return t;
}
const nightBank = nights => nights.map(nightText).join('\n\n');
// The page's HTML around the bank block, kept as bytes: each visit asks the assets only whether the file changed, and the
// night's text is dropped into the gap, so nothing re-reads 300 KB of HTML per visit
let SHELL = null;
const enc = new TextEncoder();
async function page(req, env) {
  const url = new URL(req.url);
  const res = await env.ASSETS.fetch(new Request(new URL('/', url), SHELL && SHELL.etag ? { headers: { 'if-none-match': SHELL.etag } } : {}));
  let sh = SHELL;
  if (res.status !== 304 || !sh) {
    if (!res.ok || !(res.headers.get('content-type') || '').includes('text/html')) return res;
    const gcid = String(env.GOOGLE_CLIENT_ID || '').replace(/[^\w.-]/g, '');
    const html = (await res.text()).replace('<meta name="gcid" content="">', `<meta name="gcid" content="${gcid}">`), a = html.indexOf(BANK_TAG);
    if (a < 0) return new Response(html, res);
    const h = new Headers(res.headers); h.set('cache-control', 'no-store'); h.delete('etag'); h.delete('content-length');
    const top = html.slice(0, a + BANK_TAG.length) + '\n', o0 = top.indexOf('<meta property="og:'), o1 = top.indexOf('>', top.indexOf('<meta name="twitter:card"')) + 1;
    sh = SHELL = { etag: res.headers.get('etag'), head: enc.encode(top), og: top.slice(o0, o1), o0: enc.encode(top.slice(0, o0)).length, o1: enc.encode(top.slice(0, o1)).length, tail: enc.encode('\n' + html.slice(html.indexOf('</script>', a))), h };
  }
  if (req.method === 'HEAD') return new Response(null, { status: 200, headers: sh.h });
  // a shared result or a challenge gets a preview card of its own
  const night = sharedNight(url.searchParams), own = night && night.done !== undefined;
  const grp = !night && isGroup(url.searchParams);
  const parts = own || grp ? [sh.head.subarray(0, sh.o0), enc.encode(grp ? groupTags(sh.og, url) : shareTags(sh.og, night, url)), sh.head.subarray(sh.o1)] : [sh.head];
  parts.push(enc.encode(nightBank(nightsFor(url))), sh.tail);
  const out = new Uint8Array(parts.reduce((t, x) => t + x.length, 0)); let at = 0;
  for (const x of parts) { out.set(x, at); at += x.length; }
  return new Response(out, { status: 200, headers: sh.h });
}

export default {
  async fetch(req, env) {
    const lr = learnRoute(req, pickNight, LAUNCH, isoDay); // pages of past nights, and the sitemap
    if (lr) return lr;
    const cd = await cardRoute(req, env, dayNum(isoDay(Date.now() + 864e5))); // the picture in a shared night's link preview
    if (cd) return cd;
    const m = new URL(req.url).pathname.match(CODE);
    if (m) return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
    const du = new URL(req.url).pathname.match(DUEL); // a finished challenge, kept for the friend who sent it
    if (du) {
      if (!okDay(du[1]) || du[1] < LAUNCH || du[1] > isoDay(Date.now() + 864e5)) return json({ error: 'bad night' }, 400);
      return env.DAYS.get(env.DAYS.idFromName('duel:' + du.slice(1).join(':'))).fetch(req);
    }
    const sc = new URL(req.url).pathname.match(SCORES);
    if (sc) {
      if (!okDay(sc[1])) return json({ error: 'bad night' }, 400);
      if (req.method === 'POST' && !nearToday(sc[1])) return json({ error: 'not tonight' }, 400);
      return named(await env.DAYS.get(env.DAYS.idFromName(sc[1])).fetch(req), q => fetch((env.ACCT_API || 'https://sleepblacksheep.org') + q, { signal: AbortSignal.timeout(2500) })); // Black Sheep keeps the accounts
    }
    const path = new URL(req.url).pathname;
    const nq = path.match(NIGHTQ);
    if (nq) {
      const d = nq[1];
      if (!okDay(d) || d < LAUNCH || d > isoDay(Date.now() + 864e5)) return new Response('', { status: 404 });
      return new Response(nightBank([d]), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=300' } });
    }
    if ((path === '/' || path === '/index.html') && (req.method === 'GET' || req.method === 'HEAD')) return page(req, env);
    return env.ASSETS.fetch(req);
  }
};
