// node tools/validate.js index.html [YYYY-MM-DD days] : checks the bank (build/bank.txt) (format, aliases resolve to their own star, giveaways); optionally lists the nights from a date
const fs=require('fs');const html=fs.readFileSync(process.argv[2],'utf8');
const bank=fs.readFileSync(require('path').join(__dirname,'..','build','bank.txt'),'utf8'); // the full bank; the page itself only gets what the server sends
const js=html.split('<script>\n')[1].split('</script>')[0];
const cut=(a,b)=>{const i=js.indexOf(a),j=js.indexOf(b,i);if(i<0||j<0)throw new Error('marker '+a);return js.slice(i,j)};
const src=cut('const PER_NIGHT','const skyOf')+cut('function parseBank','/* ---------- duel')+cut('const norm=','const esc=')+
 ';module.exports={parseBank,pickNight,match,suggest,dayNum,SIZE,SKYLIB,skyKey}';
const m={exports:{}};new Function('module',src)(m);const {parseBank,pickNight,match,suggest,SIZE,SKYLIB,skyKey}=m.exports;
const B=parseBank(bank);let bad=0;const err=(c,t)=>{bad++;console.log('✗',c,'::',t)};
const seen=new Set();
for(const c of B){
 if(seen.has(c.c.toLowerCase()))err(c.c,'duplicate C');seen.add(c.c.toLowerCase());
 if(!c.pearl)err(c.c,'no PEARL');
 if(!c.hint&&c.date>='2026-12-28')err(c.c,'no HINT');
 if(c.hint){if(c.hint.length>150)err(c.c,`HINT is ${c.hint.length} characters (150 at most)`);
  const w=t=>' '+t.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()+' ',h=w(c.hint);
  for(const [n,,al] of c.s)for(const a of [n,...al])if(h.includes(w(a)))err(c.c,`HINT gives away "${n}" ("${a}")`)}
 if(c.sky&&!(SKYLIB[c.s.length]||[]).some(s=>skyKey(s.n)===skyKey(c.sky)))err(c.c,`SKY "${c.sky}" is not a ${c.s.length}-star constellation in the game's list`);
 if(c.s.length<3||c.s.length>8)err(c.c,'star count '+c.s.length);
 if(c.date&&!/^\d{4}-\d\d-\d\d$/.test(c.date))err(c.c,'bad DATE');
 c.s.forEach(([n,p,al],i)=>{if(!(p>=0&&p<=100))err(c.c,'pct '+n);
  for(const a of [n,...al]){const k=match(a,c.s);if(k!==i)err(c.c,`"${a}" (star ${n}) matches ${k<0?'nothing':c.s[k][0]}`)}});
 c.d.forEach(([n,,al,note])=>{if(!note)err(c.c,'near miss without note '+n);});
 if((c.aka||c.focus)&&c.s.some(([n,,al])=>[n,...al].some(a=>a.length>3&&(' '+(c.aka+' '+c.focus).toLowerCase()+' ').includes(' '+a.toLowerCase()+' '))))err(c.c,'AKA gives away a star');
 if(c.s.some(([n,,al])=>[n,...al].some(a=>a.length>4&&(' '+c.c.toLowerCase()+' ').includes(' '+a.toLowerCase()+' '))))console.log('! title contains a star alias:',c.c);
}
// every night for the next 60 days: 5 constellations, never more than two with the same number of stars
{const d0=new Date();for(let k=0;k<60;k++){const d=new Date(d0.getTime()+k*864e5),day=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,n=pickNight(B,day),cn={};
 n.forEach(c=>cn[c.s.length]=(cn[c.s.length]||0)+1);if(n.length!==5)err(day,`night has ${n.length} constellations`);for(const [k2,v] of Object.entries(cn))if(v>2)err(day,`${v} constellations with ${k2} stars`)}}
const cnt=[0,0,0,0,0];B.forEach(c=>cnt[SIZE(c)]++);
console.log(`${B.length} constellations: ${cnt[0]} with 3 stars, ${cnt[1]} with 4, ${cnt[2]} with 5, ${cnt[3]} with 6, ${cnt[4]} with 7 or 8. ${bad} problems.`);
if(process.argv[3]){const d0=new Date(process.argv[3]+'T12:00');for(let k=0;k<+process.argv[4];k++){const d=new Date(d0.getTime()+k*864e5),s=d.toISOString().slice(0,10),n=pickNight(B,s);console.log(s,n.map(c=>`${c.c.slice(0,34)} (${c.s.length})`).join(' | '))}}
process.exit(bad?1:0)
