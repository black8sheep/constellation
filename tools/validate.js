// node tools/validate.js index.html [YYYY-MM-DD days] : checks the bank (format, aliases resolve to their own star, giveaways); optionally lists the nights from a date
const fs=require('fs');const html=fs.readFileSync(process.argv[2],'utf8');
const bank=html.split('<script type="text/plain" id="bank">')[1].split('</script>')[0];
const js=html.split('<script>\n')[1].split('</script>')[0];
const cut=(a,b)=>{const i=js.indexOf(a),j=js.indexOf(b,i);if(i<0||j<0)throw new Error('marker '+a);return js.slice(i,j)};
const src=cut('const PER_NIGHT','const BORTLE')+cut('function parseBank','/* ---------- 1v1')+cut('const norm=','const esc=')+
 ';module.exports={parseBank,pickNight,match,suggest,dayNum,SIZE}';
const m={exports:{}};new Function('module',src)(m);const {parseBank,pickNight,match,suggest,SIZE}=m.exports;
const B=parseBank(bank);let bad=0;const err=(c,t)=>{bad++;console.log('✗',c,'::',t)};
const seen=new Set();
for(const c of B){
 if(seen.has(c.c.toLowerCase()))err(c.c,'duplicate C');seen.add(c.c.toLowerCase());
 if(!c.pearl)err(c.c,'no PEARL');
 if(c.s.length<3||c.s.length>8)err(c.c,'star count '+c.s.length);
 if(c.date&&!/^\d{4}-\d\d-\d\d$/.test(c.date))err(c.c,'bad DATE');
 c.s.forEach(([n,p,al],i)=>{if(!(p>=0&&p<=100))err(c.c,'pct '+n);
  for(const a of [n,...al]){const k=match(a,c.s);if(k!==i)err(c.c,`"${a}" (star ${n}) matches ${k<0?'nothing':c.s[k][0]}`)}});
 c.d.forEach(([n,,al,note])=>{if(!note)err(c.c,'near miss without note '+n);});
 if(c.aka&&c.s.some(([n,,al])=>[n,...al].some(a=>a.length>3&&(' '+c.aka.toLowerCase()+' ').includes(' '+a.toLowerCase()+' '))))err(c.c,'AKA gives away a star');
 if(c.s.some(([n,,al])=>[n,...al].some(a=>a.length>4&&(' '+c.c.toLowerCase()+' ').includes(' '+a.toLowerCase()+' '))))console.log('! title contains a star alias:',c.c);
}
const cnt=[0,0,0];B.forEach(c=>cnt[SIZE(c)]++);
console.log(`${B.length} constellations: ${cnt[0]} triads, ${cnt[1]} with 4-5 stars, ${cnt[2]} with 6-8. ${bad} problems.`);
if(process.argv[3]){const d0=new Date(process.argv[3]+'T12:00');for(let k=0;k<+process.argv[4];k++){const d=new Date(d0.getTime()+k*864e5),s=d.toISOString().slice(0,10),n=pickNight(B,s);console.log(s,n.map(c=>`${c.c.slice(0,34)} (${c.s.length})`).join(' | '))}}
process.exit(bad?1:0)
