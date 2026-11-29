import fs from 'node:fs';
const W=3000;
const heights=new Int16Array(fs.readFileSync('public/world/terrain.bin').buffer.slice(0));
const surf=new Uint16Array(fs.readFileSync('public/world/surface.bin').buffer.slice(0));
const pal=JSON.parse(fs.readFileSync('public/world/palette.json','utf8'));
const isWater=(x,z)=>pal[surf[z*W+x]]==='minecraft:water';
const dx=0.573,dz=0.819;
for (const [cx,cz] of [[1885,1595],[1870,1580],[1900,1610]]) {
  let runs=[],cur=null;
  for(let t=-300;t<=300;t++){const x=Math.round(cx+dx*t),z=Math.round(cz+dz*t);if(x<0||z<0||x>=3000||z>=3000)continue;const w=isWater(x,z);if(w&&!cur)cur={a:t,x,z};if(!w&&cur){cur.b=t;runs.push(cur);cur=null;}}
  if(cur)runs.push({...cur,b:300});
  console.log('center',cx,cz,runs.filter(r=>r.b-r.a>3).map(r=>`${r.a}..${r.b} (${r.b-r.a}) @${r.x},${r.z}`));
}
