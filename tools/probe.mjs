import fs from 'node:fs';
const W=3000;
const heights=new Int16Array(fs.readFileSync('public/world/terrain.bin').buffer.slice(0));
const surf=new Uint16Array(fs.readFileSync('public/world/surface.bin').buffer.slice(0));
const palette=JSON.parse(fs.readFileSync('public/world/palette.json','utf8'));
const nm=(x,z)=>palette[surf[z*W+x]];
for (const x of [1450,1500,1550,1800,1850,1900]) {
  const runs=[]; let cur=null;
  for(let z=1200;z<2200;z++){const w=nm(x,z)==='minecraft:water';if(w&&!cur)cur={a:z};if(!w&&cur){cur.b=z-1;runs.push(cur);cur=null;}}
  console.log('x',x,'water z-runs',runs.filter(r=>r.b-r.a>4));
}
// deck candidates: heights in -35..-28 across whole map, print bbox and count
let pts=[];
for(let z=0;z<3000;z++)for(let x=0;x<3000;x++){const k=z*W+x;const h=heights[k];if(h>=-35&&h<=-28)pts.push([x,z,h]);}
console.log('elevated count',pts.length);
let minX=1e9,maxX=-1e9,minZ=1e9,maxZ=-1e9;for(const [x,z] of pts){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);}
console.log('bbox',minX,maxX,minZ,maxZ);
// only near bridge water area
pts=pts.filter(([x,z])=>x>1780&&x<1990&&z>1350&&z<1850);
minX=1e9;maxX=-1e9;minZ=1e9;maxZ=-1e9;for(const [x,z] of pts){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);}
console.log('bridge-area elevated',pts.length,'bbox',minX,maxX,minZ,maxZ);
for(let z=1400;z<=1850;z+=10){let row='';for(let x=1780;x<=1990;x+=5){const k=z*W+x;row+=heights[k]>=-35&&heights[k]<=-28?'#':(nm(x,z)==='minecraft:water'?'~':'.');}console.log(String(z).padStart(4),row);}
