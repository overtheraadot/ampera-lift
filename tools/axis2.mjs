import fs from 'node:fs';
const W=3000;
const heights=new Int16Array(fs.readFileSync('public/world/terrain.bin').buffer.slice(0));
const surf=new Uint16Array(fs.readFileSync('public/world/surface.bin').buffer.slice(0));
const pal=JSON.parse(fs.readFileSync('public/world/palette.json','utf8'));
const isWater=(x,z)=>pal[surf[z*W+x]]==='minecraft:water';
const sx=0.50, sz=0.866;
for (const [cx,cz] of [[1860,1540],[1870,1550],[1880,1560],[1890,1570],[1900,1580]]) {
  let first=null,last=null;
  for(let t=-200;t<=200;t++){const x=Math.round(cx+sx*t),z=Math.round(cz+sz*t);if(x<0||z<0||x>=3000||z>=3000)continue;if(isWater(x,z)){if(first===null)first=t;last=t;}}
  console.log('center',cx,cz,'water t',first,last,'len',last-first,'start',Math.round(cx+sx*first),Math.round(cz+sz*first),'end',Math.round(cx+sx*last),Math.round(cz+sz*last));
}
// check land at offsets along axis from candidate
