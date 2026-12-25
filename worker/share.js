// Shared results: /?c=<night> and duel challenges /?vs=<night> open the game on that night, and their link previews say how that
// night went: a title with the score and a star chart with every star that was lit (worker/card.js).
// The bytes in ?c= are written by packC in build/game.js
import { cardPath, SIZE } from './card.js';
const raw = q => atob(q.replace(/-/g, '+').replace(/_/g, '/'));
const day0 = Date.UTC(2026, 11, 3, 12), SETS = 5;
const pop = m => { let c = 0; for (m &= 255; m; m >>= 1) c += m & 1; return c; };

// { d: night, n: its number, done: constellations completed, stars } or null for anything malformed; no score on an invitation or a finished match
export function sharedNight(q) {
  try {
    const c = q.get('c'), vs = q.get('vs');
    if (q.get('room')) return null;
    const night = (d, n, rows) => ({ d, n, ...(rows ? { rows, done: rows.filter(r => r[0] === (1 << r[1]) - 1).length, stars: rows.reduce((t, r) => t + pop(r[0]), 0) } : {}) });
    if (vs) {
      const o = JSON.parse(decodeURIComponent(escape(raw(vs)))), rows = o.p.length === 1 && o.p[0].r.length === SETS ? o.p[0].r.map(r => [r[0], r[2]]) : null;
      return night(o.d, Math.round((Date.parse(o.d + 'T12:00:00Z') - day0) / 864e5) + 1, rows);
    }
    if (!c || c.length > 260) return null;
    const b = [...raw(c)].map(x => x.charCodeAt(0)), n = b[1] << 8 | b[2], rows = [];
    // 18: a challenge to one friend, or a finished duel. Both picture the sky of whoever sends the link: the challenger's, or for a
    // finished duel the friend's who just played (the second player). Its title doesn't say who won: opening the link does
    if (b[0] === 18 && n) {
      let i = 7, k = 0;
      while (i < b.length) { i += 5 + b[i + 4]; k++; rows.length = 0; for (let j = 0; j < SETS; j++) rows.push([b[i + 4 * j], b[i + 4 * j + 3]]); i += 4 * SETS; }
      const d = new Date(day0 + (n - 1) * 864e5).toISOString().slice(0, 10);
      return i !== b.length || k > 2 ? null : k ? { ...night(d, n, rows), ...(k === 2 ? { k } : {}) } : null;
    }
    if (b[0] !== 16 || !n || b.length !== 11 + 4 * SETS) return null;
    for (let i = 11; i < b.length; i += 4) rows.push([b[i], b[i + 3]]);
    return night(new Date(day0 + (n - 1) * 864e5).toISOString().slice(0, 10), n, rows);
  } catch (e) { return null; }
}

// the page's og: tags, rewritten for that night. s holds only numbers by now, so nothing from the link reaches the page as text
export function shareTags(og, s, url) {
  const key = url.searchParams.get('c') ? 'c' : 'vs', self = `${url.origin}/?${key}=${url.searchParams.get(key).replace(/[^\w-]/g, '')}`;
  const set = { 'og:title': s.k ? 'See who won' : s.done ? `I relit ${s.done} of ${SETS} constellations. Can you ${s.done === SETS ? 'match that' : 'beat it'}?` : `I lit ${s.stars} star${s.stars === 1 ? '' : 's'} tonight. Can you beat it?`,
    'og:description': s.k ? `Constellation #${s.n}: a duel between two stargazers.` : `Constellation #${s.n}. Play the same ${SETS} constellations, then see who won.`, 'og:url': self,
    'og:image': `https://medconstellation.org${cardPath(s.n, s.rows)}`, 'og:image:width': SIZE, 'og:image:height': SIZE };
  return og.replace(/(<meta property="(og:[a-z:]+)" content=")[^"]*/g, (m, a, k) => set[k] ? a + set[k] : m).replace('summary_large_image', 'summary'); // a square picture
}

// a group link, /?g=<8 letters>: its card invites the group to play
export const isGroup = q => /^[a-z2-9]{8}$/.test((q.get('g') || '').toLowerCase());
export function groupTags(og, url) {
  const set = { 'og:title': 'Play Constellation with your group', 'og:description': 'Five medical constellations, everyone on their own phone, one ranking. Free, with no accounts.', 'og:url': `${url.origin}/?g=${url.searchParams.get('g').toLowerCase()}`, 'og:image': 'https://medconstellation.org/icons/share-groups.png' };
  return og.replace(/(<meta property="(og:[a-z]+)" content=")[^"]*/g, (m, a, k) => set[k] ? a + set[k] : m);
}
