// Draws figures/card.bin, the empty star chart that worker/card.js lights the stars on. Run it only to change the chart's look:
//   npm i playwright && node build/cardbase.mjs
// The file: the chart (540 x 540 bytes), the same rows from 430 down with the other words, then the scores 0/5 to 5/5 (110 x 48 each).
import { chromium } from 'playwright'; import fs from 'fs';
const S = 540, C = 270, FOOT = 430, D = { x: 215, y: 246, w: 110, h: 48 }, here = new URL('.', import.meta.url).pathname;
const font = fs.readFileSync(here + '../fonts/atkinson-700.woff2').toString('base64');
const pt = (r, d) => `${(C + Math.cos(d * Math.PI / 180) * r).toFixed(2)} ${(C + Math.sin(d * Math.PI / 180) * r).toFixed(2)}`;
const G = o => `stroke="rgb(${o * 17},${o * 17},${o * 17})"`, ring = (r, w, o) => `<circle cx="${C}" cy="${C}" r="${r}" fill="none" stroke-width="${w}" ${G(o)}/>`;
const gold = foot => `${ring(265, 4.5, 9)}${ring(258.5, 1.2, 6)}${ring(222, 2, 9)}${ring(52, 2.6, 9)}
${[0, 1, 2, 3, 4].map(i => `<path d="M${pt(52, -54 + i * 72)}L${pt(222, -54 + i * 72)}" stroke-width="1.4" ${G(4)}/>`).join('')}
${Array.from({ length: 72 }, (_, i) => `<path d="M${pt(222, i * 5)}L${pt(i % 6 ? 226.5 : 231, i * 5)}" stroke-width="${i % 6 ? 1.3 : 2.6}" ${G(8)}/>`).join('')}
<path id="a" d="M${pt(233, 180)}A233 233 0 0 1 ${pt(233, 0)}" fill="none"/><path id="b" d="M${pt(250.5, 180)}A250.5 250.5 0 0 0 ${pt(250.5, 0)}" fill="none"/>
<g font-family="AH" font-weight="700" font-size="25" fill="rgb(180,180,180)" text-anchor="middle"><text letter-spacing="8"><textPath href="#a" startOffset="50%">CONSTELLATION</textPath></text><text letter-spacing="4.5"><textPath href="#b" startOffset="50%">${foot}</textPath></text></g>`;
let seed = 19; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const dust = Array.from({ length: 95 }, () => { const a = r() * 360, d = 62 + 155 * Math.sqrt(r()), s = r(); return `<circle cx="${pt(d, a).split(' ')[0]}" cy="${pt(d, a).split(' ')[1]}" r="${s > .85 ? 1.3 : .8}" fill="rgb(150,150,150)"/>`; }).join('');
const blue = `<defs><radialGradient id="g"><stop offset="0" stop-color="rgb(44,44,44)"/><stop offset="1" stop-color="rgb(12,12,12)"/></radialGradient></defs><circle cx="${C}" cy="${C}" r="268" fill="rgb(40,40,40)"/><circle cx="${C}" cy="${C}" r="222" fill="url(#g)"/>${dust}<circle cx="${C}" cy="${C}" r="52" fill="rgb(34,34,34)"/>`;
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--disable-lcd-text'] }), p = await b.newPage({ viewport: { width: S, height: S } });
const shot = async body => { await p.setContent(`<style>@font-face{font-family:AH;font-weight:700;src:url(data:font/woff2;base64,${font})}body{margin:0;background:#000}</style><svg width="${S}" height="${S}">${body}</svg>`); await p.evaluate(() => document.fonts.load('700 20px AH')); await p.waitForTimeout(150);
  const u = (await p.screenshot()).toString('base64'); return p.evaluate(async u => { const i = new Image(); i.src = 'data:image/png;base64,' + u; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, i.width, i.height).data, o = []; for (let k = 0; k < d.length; k += 4) o.push(d[k]); return o; }, u); };
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], B = await shot(blue), G1 = await shot(gold('CAN YOU BEAT IT?')), G2 = await shot(gold('CAN YOU MATCH THAT?'));
const cell = (Gx, i) => { const x = i % S, y = i / S | 0, d = Math.hypot(x + .5 - C, y + .5 - C), g = Math.round(Gx[i] / 17); if (d > 266.2) return 240 | Math.max(0, Math.min(15, Math.round((267.7 - d) * 15 / 1.5)));
  return Math.min(14, Math.max(0, Math.floor(B[i] / 17 + (BAY[(y & 3) * 4 + (x & 3)] + .5) / 16))) << 4 | g; };
const out = []; for (let i = 0; i < S * S; i++) out.push(cell(G1, i)); for (let i = FOOT * S; i < S * S; i++) out.push(cell(G2, i));
for (let n = 0; n <= 5; n++) { const T = await shot(`<text x="${C}" y="${C + 16}" font-family="AH" font-weight="700" font-size="46" fill="#fff" text-anchor="middle">${n}/5</text>`); for (let y = 0; y < D.h; y++) for (let x = 0; x < D.w; x++) out.push(Math.round(T[(D.y + y) * S + D.x + x] / 17)); }
fs.writeFileSync(here + '../figures/card.bin', Uint8Array.from(out)); console.log(out.length, 'bytes'); await b.close();
