import fs from 'node:fs';
const W=3000;
const heights=new Int16Array(fs.readFileSync('public/world/terrain.bin').buffer.slice(0));
const surf=new Uint16Array(fs.readFileSync('public/world/surface.bin').buffer.slice(0));
const pal=JSON.parse(fs.readFileSync('public/world/palette.json','utf8'));
const isWater=(x,z)=>pal[surf[z*W+x]]==='minecraft:water';
// sample candidate axes through bridge area
for (const ax of [0.35,0.4,0.45,0.5,0.55,0.6]) {
  const len=Math.hypot(ax,1), dx=ax/len, dz=1/len;
  // center 1900,1600; walk t in [-250,250]
  let first=null,last=null;
  for(let t=-250;t<=250;t++){const x=Math.round(1900+dx*t),z=Math.round(1600+dz*t);if(x<0||z<0||x>=3000||z>=3000)continue;if(isWater(x,z)){if(first===null)first=t;last=t;}}
  console.log('slope',ax,'dir',dx.toFixed(2),dz.toFixed(2),'water t',first,'to',last,'len',last-first,'start',Math.round(1900+dx*first),Math.round(1600+dz*first),'end',Math.round(1900+dx*last),Math.round(1600+dz*last));
}
