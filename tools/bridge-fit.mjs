import fs from 'node:fs';
const W=3000;
const hb=fs.readFileSync('public/world/terrain.bin');
const heights=new Int16Array(hb.buffer,hb.byteOffset,hb.byteLength/2);
const sb=fs.readFileSync('public/world/surface.bin');
const surf=new Uint16Array(sb.buffer,sb.byteOffset,sb.byteLength/2);
const pal=JSON.parse(fs.readFileSync('public/world/palette.json','utf8'));
const nm=(x,z)=>pal[surf[z*W+x]].replace('minecraft:','');
// deck cells: quartz-ish tops at y -34..-29
let pts=[];
for(let z=1150;z<1950;z++)for(let x=1600;x<2200;x++){const k=z*W+x;const h=heights[k];const n=nm(x,z);
 if(h>=-34&&h<=-28) pts.push([x,z,h,n]);}
console.log('deck pts',pts.length);
const names={};for(const p of pts)names[p[3]]=(names[p[3]]||0)+1;
console.log('deck names',Object.entries(names).sort((a,b)=>b[1]-a[1]).slice(0,15));
// fit line by PCA
let mx=0,mz=0;for(const p of pts){mx+=p[0];mz+=p[1];}mx/=pts.length;mz/=pts.length;
let sxx=0,sxz=0,szz=0;for(const p of pts){const dx=p[0]-mx,dz=p[1]-mz;sxx+=dx*dx;sxz+=dx*dz;szz+=dz*dz;}
const theta=0.5*Math.atan2(2*sxz,sxx-szz);
console.log('centroid',mx.toFixed(1),mz.toFixed(1),'angle',theta*180/Math.PI,'dir',Math.cos(theta).toFixed(3),Math.sin(theta).toFixed(3));
const dx=Math.cos(theta),dz=Math.sin(theta),px=-dz,pz=dx;
let minS=1e9,maxS=-1e9,minU=1e9,maxU=-1e9;const hist=new Map();
for(const p of pts){const rx=p[0]-mx,rz=p[1]-mz;const s=rx*dx+rz*dz,u=rx*px+rz*pz;
 minS=Math.min(minS,s);maxS=Math.max(maxS,s);minU=Math.min(minU,u);maxU=Math.max(maxU,u);
 const b=Math.round(s/25)*25;hist.set(b,(hist.get(b)||0)+1);}
console.log('s range',minS.toFixed(0),maxS.toFixed(0),'u range',minU.toFixed(0),maxU.toFixed(0));
console.log('s hist',[...hist.entries()].sort((a,b)=>a[0]-b[0]).map(([k,v])=>k+':'+v).join(' '));
// cross-sections at several s
for(const sTarget of [-200,-100,0,100,200,250]){
 const sec=[];
 for(const p of pts){const rx=p[0]-mx,rz=p[1]-mz;const s=rx*dx+rz*dz,u=rx*px+rz*pz;
  if(Math.abs(s-sTarget)<3)sec.push([u.toFixed(1),p[2],p[3]]);}
 sec.sort((a,b)=>a[0]-b[0]);
 console.log('s=',sTarget,'u:',sec.map(x=>x[0]+'/'+x[1]+'/'+x[2].slice(0,6)).join(' '));
}
// elevated non-deck structures near river (towers) heights > -28
let towers=[];
for(let z=1350;z<1850;z++)for(let x=1750;x<2050;x++){const k=z*W+x;const h=heights[k];if(h>-28&&h<10){towers.push([x,z,h,nm(x,z)]);}}
console.log('high pts near bridge',towers.length);
const grid=new Map();
for(const [x,z,h] of towers){const gx=Math.round(x/10),gz=Math.round(z/10);const k=gx+','+gz;const cur=grid.get(k)||[0,0,-99,''];cur[0]++;cur[1]=gx*10;cur[2]=Math.max(cur[2],h);grid.set(k,cur);}
console.log([...grid.values()].sort((a,b)=>b[0]-a[0]).slice(0,20).map(v=>`${v[1]},${v[2]} n=${v[0]} maxY=${v[2]}`).join('\n'));
