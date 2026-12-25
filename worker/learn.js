// Pages made from past nights, so search engines can bring in students:
//   /learn                 every past constellation, grouped by organ system
//   /learn/<slug>          one constellation: its classic features, mnemonic and pearl
//   /sitemap.xml           the home page and all of these
// Everything is built from build/bank.txt on request. A constellation appears only once its first night is over everywhere on Earth,
// so nothing here gives away tonight or an upcoming night, and new pages add themselves.

const SITE = 'https://medconstellation.org';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slugOf = s => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90).replace(/-+$/, '');

const CSS = `:root{--bg:#0a1022;--card:#131b33;--line:#2b3757;--ink:#eef2fb;--mute:#a9b7d6;--gold:#f3d993}*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:400 17px/1.6 "Atkinson Hyperlegible",system-ui,sans-serif}
@font-face{font-family:"Atkinson Hyperlegible";src:url(/fonts/atkinson-400.woff2) format("woff2");font-weight:400;font-display:swap}@font-face{font-family:"Atkinson Hyperlegible";src:url(/fonts/atkinson-700.woff2) format("woff2");font-weight:700;font-display:swap}@font-face{font-family:"Pixelify Sans";src:url(/fonts/pixelify-sans-600.woff2) format("woff2");font-weight:600;font-display:swap}
main{max-width:720px;margin:0 auto;padding:20px 18px 48px}a{color:var(--gold)}nav{display:flex;justify-content:space-between;gap:12px;align-items:center;margin-bottom:26px}nav a{text-decoration:none}.logo{font:600 21px "Pixelify Sans",sans-serif;letter-spacing:.04em}
h1{font-size:clamp(26px,5vw,36px);line-height:1.2;margin:0 0 8px}h2{font-size:20px;margin:30px 0 8px;color:var(--gold)}.sub{color:var(--mute);margin:0 0 20px}
ol,ul{margin:0;padding-left:26px}li{margin:4px 0}.pearl{background:var(--card);border-left:4px solid var(--gold);padding:12px 16px;margin:0}
.play{display:inline-block;background:var(--gold);color:#1a2233;font-weight:700;text-decoration:none;padding:12px 20px;border-radius:10px;margin:8px 0}.box{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px 18px;margin:30px 0}.box p{margin:0 0 8px}
footer{border-top:1px solid var(--line);margin-top:36px;padding-top:14px;color:var(--mute);font-size:14px}`;
const page = ({ title, desc, path, body, ld }) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${SITE}${path}"><link rel="icon" href="/favicon.ico"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${SITE}${path}"><meta property="og:type" content="article"><meta property="og:image" content="${SITE}/icons/share-1200x630.png"><meta name="twitter:card" content="summary_large_image">${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}<style>${CSS}</style></head><body><main><nav><a class="logo" href="/?ref=learn">Constellation</a><a href="/learn">All past constellations</a></nav>${body}<footer>From Constellation, a free daily medical trivia game. For study only, not medical advice.</footer></main></body></html>`;
const html = (s, status = 200) => new Response(s, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': status === 200 ? 'public, max-age=3600' : 'no-store' } });

// a constellation's lines as the bank writes them, read into parts
const read = p => {
  const o = { c: p.c, aka: '', focus: '', mn: '', pearl: '', topic: 'Multisystem disorders', s: [], d: [] }, K = { AKA: 'aka', FOCUS: 'focus', MNEMONIC: 'mn', PEARL: 'pearl', TOPIC: 'topic' };
  for (const l of p.lines) {
    const m = l.match(/^([A-Z]+)\s*:\s*(.*)$/i), f = l.slice(1).split('|').map(x => (x || '').trim());
    if (l[0] === '*') o.s.push(f[0]); else if (l[0] === '~') o.d.push([f[0], f[2] || '']); else if (m && K[m[1].toUpperCase()]) o[K[m[1].toUpperCase()]] = m[2];
  }
  return o;
};
const PLAY = `<div class="box"><p>Five new constellations every night. Name the classic features to relight the sky before the timer runs out.</p><a class="play" href="/?ref=learn">Play tonight's Constellation</a></div>`;

// one entry per past constellation, oldest first; worked out again only when another night ends
let MADE = null;
function entries(pick, first, isoDay) {
  const upto = isoDay(Date.now() - 36 * 3600e3); // the last night that is over even at UTC-12
  if (MADE && MADE.upto === upto) return MADE;
  const list = [], by = new Map(), seen = new Set();
  for (let d = first; d <= upto; d = isoDay(Date.parse(d + 'T12:00:00Z') + 864e5)) for (const p of pick(d)) {
    if (seen.has(p.c)) continue; seen.add(p.c);
    const o = read(p); let s = slugOf(o.c); while (by.has(s)) s += '-2';
    const e = { p: o, slug: s, h: o.c, d }; by.set(s, e); list.push(e);
  }
  return (MADE = { upto, list, by });
}

export function learnRoute(req, pick, first, isoDay) {
  const path = new URL(req.url).pathname.replace(/(.)\/$/, '$1');
  if (path !== '/sitemap.xml' && path !== '/learn' && !path.startsWith('/learn/')) return null;
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('', { status: 405 });
  const from = /^[a-z0-9-]{2,24}$/.exec(new URL(req.url).searchParams.get('ref') || '')?.[0]; // a shared link to a past page keeps its source on the play button
  const out = s => html(from ? s.replaceAll('/?ref=learn', '/?ref=' + from) : s);
  const { list, by } = entries(pick, first, isoDay);
  if (path === '/sitemap.xml') {
    const u = (loc, mod) => `  <url><loc>${SITE}${loc}</loc>${mod ? `<lastmod>${mod}</lastmod>` : ''}</url>`;
    return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[u('/'), u('/learn'), ...list.map(e => u('/learn/' + e.slug, e.d))].join('\n')}\n</urlset>\n`, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
  }
  if (path === '/learn') {
    const g = new Map(); for (const e of list) (g.get(e.p.topic) || g.set(e.p.topic, []).get(e.p.topic)).push(e);
    return out(page({ title: 'Classic features, triads and mnemonics by organ system | Constellation', desc: `${list.length} syndromes, triads and mnemonic sets with their classic features and a teaching pearl, from past nights of Constellation.`, path,
      body: `<h1>Classic features, one constellation at a time</h1><p class="sub">${list.length} syndromes, triads and mnemonic sets from past nights, each with its classic features and a teaching pearl. More are added every day.</p>${[...g].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([t, es]) => `<h2>${esc(t)}</h2><ul>${es.map(e => `<li><a href="/learn/${e.slug}">${esc(e.h)}</a></li>`).join('')}</ul>`).join('')}${PLAY}<p>Want more to play? See <a href="https://sleepblacksheep.org/daily-medical-games">daily medical games, compared</a>.</p>` }));
  }
  const e = by.get(path.slice(7));
  if (!e) return html(page({ title: 'Not found | Constellation', desc: '', path: '/learn', body: `<h1>That page isn't here</h1><p><a href="/learn">See every past constellation</a></p>${PLAY}` }), 404);
  const o = e.p, rel = list.filter(x => x !== e && x.p.topic === o.topic).slice(0, 6), lead = [o.aka, o.focus && o.focus[0].toUpperCase() + o.focus.slice(1), o.topic].filter(Boolean).join('. ');
  return out(page({ title: `${e.h}: classic features${o.mn ? ' and mnemonic' : ''} | Constellation`, desc: `The ${o.s.length} classic features of ${e.h}${o.focus ? ' (' + o.focus + ')' : ''}: ${o.s.join(', ')}.`.slice(0, 300), path,
    ld: { '@context': 'https://schema.org', '@type': 'LearningResource', name: `${e.h}: classic features`, url: SITE + path, learningResourceType: 'Study list', isAccessibleForFree: true, inLanguage: 'en', about: e.h, datePublished: e.d, publisher: { '@type': 'Organization', name: 'Constellation', url: SITE } },
    body: `<h1>${esc(e.h)}</h1><p class="sub">${esc(lead)}.</p><h2>Classic features</h2><ul>${o.s.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${o.mn ? `<h2>Mnemonic</h2><p>${esc(o.mn)}</p>` : ''}<h2>Teaching pearl</h2><p class="pearl">${esc(o.pearl)}</p>${o.d.length ? `<h2>Related, but not in the set</h2><ul>${o.d.map(([n, t]) => `<li><b>${esc(n)}.</b> ${esc(t)}</li>`).join('')}</ul>` : ''}${PLAY}${rel.length ? `<h2>More in ${esc(o.topic)}</h2><ul>${rel.map(x => `<li><a href="/learn/${x.slug}">${esc(x.h)}</a></li>`).join('')}</ul>` : ''}` }));
}
