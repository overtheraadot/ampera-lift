import fs from 'node:fs';
const W=3000,Hh=3000;
const heights=new Int16Array(fs.readFileSync('public/world/terrain.bin').buffer.slice(0));
const surf=new Uint16Array(fs.readFileSync('public/world/surface.bin').buffer.slice(0));
const palette=JSON.parse(fs.readFileSync('public/world/palette.json','utf8'));
const name=(i)=>palette[surf[i]];
console.log('spawn col', heights[1506*W+1500], name(1506*W+1500));
for (const [x,z] of [[1500,1506],[1500,1510],[1800,1500],[1900,1600],[2000,1700],[1850,1550],[1950,1650],[1750,1450],[1600,1506]]) console.log(x,z,heights[z*W+x],name(z*W+x));
// all elevated deck-ish cells (top y >= -35 and <= -25)
let pts=[];
for(let z=1300;z<2000;z++)for(let x=1300;x<2200;x++){const k=z*W+x;const h=heights[k];if(h>=-35&&h<=-25&&(name(k).includes('quartz')||name(k).includes('white_concrete')||name(k).includes('smooth_stone')))pts.push([x,z,h]);}
console.log('deck-ish pts',pts.length);
if(pts.length){let minX=1e9,maxX=-1e9,minZ=1e9,maxZ=-1e9;for(const [x,z] of pts){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);}console.log('bbox',minX,maxX,minZ,maxZ);
// print coarse occupancy
for(let z=minZ;z<=maxZ;z+=10){let row='';for(let x=minX;x<=maxX;x+=10){const k=z*W+x;row+=(heights[k]>=-35&&heights[k]<=-25)?'#':'.';}console.log(String(z).padStart(5),row);}}
// water columns near z=1506
let runs=[],cur=null;
for(let x=0;x<3000;x++){const k=1506*W+x;const w=name(k)==='minecraft:water';if(w&&!cur)cur={a:x};if(!w&&cur){cur.b=x-1;runs.push(cur);cur=null;}}
if(cur)runs.push({a:cur.a,b:2999});
console.log('water runs z=1506',runs.filter(r=>r.b-r.a>2).slice(0,10));
