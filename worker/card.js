// The picture in a shared result's link preview: a round star chart of that night, drawn from the link itself, with every
// star the player lit shining in its place. /card/<night>-<stars lit as bits>.<stars>-... (five of them).png
// The empty chart (rings, words, the score's digits) is drawn ahead by build/cardbase.mjs into figures/card.bin; the stars go on here.
//
// One byte per pixel: high 4 bits = how blue (0 night to 14 pale), low 4 bits = how much gold light lies on it (1-9 gold, 10-15 toward
// white). High bits 15 = outside the chart: gold at low/15 opacity, so the round edge is smooth and the corners are see-through.
import SKIES from './skies.js';
export const SIZE = 540;
const C = SIZE / 2, RIN = 222, HUB = 52, RHO = 139, BOX = 104;
const DIGITS = { x: 215, y: 246, w: 110, h: 48 }, FOOT = 430; // the score's place; the row where the words under the chart begin
const PATH = /^\/card\/(\d{1,5})((?:-\d{1,3}\.[3-8]){5})\.png$/;
export const cardPath = (n, rows) => `/card/${n}-${rows.map(r => r[0] + '.' + r[1]).join('-')}.png`;

const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const PAL = (() => {
  const stops = [[0, [5, 9, 32]], [3, [13, 23, 66]], [7, [38, 56, 146]], [10, [84, 104, 190]], [14, [196, 207, 248]]];
  const blue = i => { const k = stops.findIndex((s, j) => i <= stops[j + 1][0]); return mix(stops[k][1], stops[k + 1][1], (i - stops[k][0]) / (stops[k + 1][0] - stops[k][0])); };
  const gold = [243, 201, 106], pal = new Uint8Array(768), alpha = new Uint8Array(256).fill(255);
  for (let b = 0; b < 16; b++) for (let g = 0; g < 16; g++) {
    const c = b === 15 ? gold : g <= 9 ? mix(blue(b), gold, g / 9) : mix(gold, [255, 253, 244], (g - 9) / 6);
    pal.set(c, (b * 16 + g) * 3); if (b === 15) alpha[b * 16 + g] = Math.round(g * 17);
  }
  return { pal, alpha };
})();
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function chunk(type, data) {
  const o = new Uint8Array(data.length + 12), v = new DataView(o.buffer); v.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) o[4 + i] = type.charCodeAt(i);
  o.set(data, 8); let c = 0xffffffff; for (let i = 4; i < o.length - 4; i++) c = CRC[(c ^ o[i]) & 255] ^ (c >>> 8);
  v.setUint32(o.length - 4, (c ^ 0xffffffff) >>> 0); return o;
}
async function png(px) {
  const raw = new Uint8Array((SIZE + 1) * SIZE); for (let y = 0; y < SIZE; y++) raw.set(px.subarray(y * SIZE, (y + 1) * SIZE), y * (SIZE + 1) + 1);
  const z = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const h = new Uint8Array(13), v = new DataView(h.buffer); v.setUint32(0, SIZE); v.setUint32(4, SIZE); h[8] = 8; h[9] = 3;
  return new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('PLTE', PAL.pal), chunk('tRNS', PAL.alpha), chunk('IDAT', z), chunk('IEND', new Uint8Array(0))]).arrayBuffer();
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16 - .5);
// lay light (gold) or pale blue on the chart: the brighter of what is there and what is added wins
const lay = (px, x0, y0, x1, y1, f, blue) => {
  for (let y = Math.max(0, y0 | 0); y <= Math.min(SIZE - 1, y1); y++) for (let x = Math.max(0, x0 | 0); x <= Math.min(SIZE - 1, x1); x++) {
    const w = f(x + .5, y + .5); if (w <= .5) continue;
    const i = y * SIZE + x, p = px[i], b = p >> 4, g = p & 15; if (b === 15) continue;
    const v = Math.min(blue ? 14 : 15, Math.round(w + (w < 9 ? BAYER[(y & 3) * 4 + (x & 3)] * .9 : 0)));
    if (blue) { if (v > b) px[i] = v << 4 | g; } else if (v > g) px[i] = b << 4 | v;
  }
};
const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
// a lit star: a halo and a four-pointed glint, 48 x 48
const STAR = (() => {
  const o = new Uint8Array(48 * 48);
  for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
    const dx = Math.abs(x + .5 - 24), dy = Math.abs(y + .5 - 24), d = Math.hypot(dx, dy), w = Math.max(7.6 * Math.exp(-d * d / 88), 15 * clamp((3.72 - Math.sqrt(dx) - Math.sqrt(dy)) * 1.5), 15 * clamp(4.3 - d));
    o[y * 48 + x] = w <= .5 ? 0 : Math.min(15, Math.round(w + (w < 9 ? BAYER[(y & 3) * 4 + (x & 3)] * .9 : 0)));
  }
  return o;
})();
const dSeg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)); return [Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy), t]; };

function draw(base, rows, shapes) {
  const px = base.slice(0, SIZE * SIZE), done = rows.filter(([m, n]) => m === (1 << n) - 1).length;
  // the words under the chart and the score in the middle
  if (done === rows.length) px.set(base.subarray(SIZE * SIZE, SIZE * SIZE + (SIZE - FOOT) * SIZE), FOOT * SIZE);
  const dg = SIZE * SIZE + (SIZE - FOOT) * SIZE + done * DIGITS.w * DIGITS.h;
  for (let y = 0; y < DIGITS.h; y++) for (let x = 0; x < DIGITS.w; x++) { const i = (DIGITS.y + y) * SIZE + DIGITS.x + x, g = base[dg + y * DIGITS.w + x]; if (g) px[i] = px[i] & 240 | g; }
  rows.forEach(([m, n], s) => {
    const mid = (-90 + 72 * s) * Math.PI / 180, ux = Math.cos(mid), uy = Math.sin(mid), full = m === (1 << n) - 1, cos36 = Math.cos(Math.PI / 5);
    if (full) { // a finished constellation: its part of the sky brightens
      const far = (RIN - 1) ** 2, near = (HUB + 1) ** 2;
      for (let y = C - RIN | 0; y < C + RIN; y++) for (let x = C - RIN | 0; x < C + RIN; x++) {
        const dx = x + .5 - C, dy = y + .5 - C, a = dx * ux + dy * uy; if (a <= 0) continue;
        const d = dx * dx + dy * dy; if (d > far || d < near || a * a < d * cos36 * cos36) continue;
        const i = y * SIZE + x, b = px[i] >> 4; px[i] = Math.min(14, b + 4) << 4 | px[i] & 15;
      }
    }
    const sh = shapes[s], xs = sh.p.map(p => p[0]), ys = sh.p.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
    const k = Math.min(BOX / (w || 1), BOX * .86 / (h || 1)), P = sh.p.map(([x, y]) => [C + ux * RHO + (x - x0 - w / 2) * k, C + uy * RHO + (y - y0 - h / 2) * k]), lit = i => m >> i & 1;
    for (const [a, b] of sh.e) {
      const A = P[a], B = P[b], on = lit(a) && lit(b), len = Math.hypot(A[0] - B[0], A[1] - B[1]), pad = on ? 13 : 3, bx = [Math.min(A[0], B[0]) - pad, Math.min(A[1], B[1]) - pad, Math.max(A[0], B[0]) + pad, Math.max(A[1], B[1]) + pad];
      if (on) lay(px, ...bx, (x, y) => { const [d] = dSeg(x, y, A, B); return Math.max(10.5 * clamp(2.1 - d), 4.6 * Math.exp(-d * d / 34)); });
      else lay(px, ...bx, (x, y) => { const [d, t] = dSeg(x, y, A, B), q = t * len; return q < 9 || q > len - 9 ? 0 : 10 * clamp(1.5 - Math.hypot(d, (q % 8) - 4)) * 1.1; }, true);
    }
    P.forEach(([cx, cy], i) => {
      if (lit(i)) { // a lit star
        const X = Math.round(cx - 24), Y = Math.round(cy - 24);
        for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const v = STAR[y * 48 + x]; if (!v) continue; const j = (Y + y) * SIZE + X + x; if (v > (px[j] & 15) && px[j] < 240) px[j] = px[j] & 240 | v; }
      } else { // a dark one: an open ring
        lay(px, cx - 7, cy - 7, cx + 7, cy + 7, (x, y) => 13.5 * clamp(1.75 - Math.abs(Math.hypot(x - cx, y - cy) - 4.4)), true);
      }
    });
  });
  return px;
}

const parse = path => { const m = path.match(PATH); if (!m) return null; const n = +m[1], rows = m[2].slice(1).split('-').map(x => x.split('.').map(Number)); return { n, rows, ok: n > 0 && rows.every(([b, k]) => b < 1 << k) }; };

// The page's side: each picture is drawn once, by a Durable Object (an ordinary request has only 10 ms of processor time on the
// free plan), and then comes from the cache. last: the newest night there is
export async function cardRoute(req, env, last) {
  const url = new URL(req.url), q = parse(url.pathname);
  if (!q) return null;
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('', { status: 405 });
  if (!q.ok || q.n > last) return new Response('', { status: 404 });
  const key = new Request(url.origin + url.pathname), hit = await caches.default.match(key);
  if (hit) return hit;
  const res = await env.DAYS.get(env.DAYS.idFromName('cards')).fetch(key);
  if (res.ok) await caches.default.put(key, res.clone());
  return res;
}

let BASE = null;
// The Durable Object's side (Day in worker/index.js); nothing is stored. namesOf(n): night n's constellations as { c: name, n: stars,
// sky: the figure it asks for }; hash: the game's strHash
export async function cardImage(req, env, namesOf, hash) {
  const url = new URL(req.url), { n, rows } = parse(url.pathname);
  if (!BASE) { const r = await env.ASSETS.fetch(new Request(new URL('/figures/card.bin', url))); if (!r.ok) return new Response('', { status: 503 }); BASE = new Uint8Array(await r.arrayBuffer()); }
  const names = namesOf(n), plain = s => s.toLowerCase().replace(/^the /, '').replace(/[^a-z]/g, '');
  const shapes = rows.map(([, k], i) => {
    const L = SKIES[k], c = names[i] && names[i].n === k ? names[i] : { c: String(i) };
    return (c.sky && L.find(s => plain(s.n) === plain(c.sky))) || L[(Math.floor((n - 1) / 2) + hash(c.c)) % L.length]; // skyOfC in build/game.js
  });
  return new Response(await png(draw(BASE, rows, shapes)), { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=604800' } });
}
