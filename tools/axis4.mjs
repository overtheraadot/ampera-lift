import fs from 'node:fs';
const W=3000;
const hb=fs.readFileSync('public/world/terrain.bin');
const heights=new Int16Array(hb.buffer,hb.byteOffset,hb.byteLength/2);
const sb=fs.readFileSync('public/world/surface.bin');
const surf=new Uint16Array(sb.buffer,sb.byteOffset,sb.byteLength/2);
const pal=JSON.parse(fs.readFileSync('public/world/palette.json','utf8'));
const nm=(x,z)=>pal[surf[z*W+x]].replace('minecraft:','');
const dx=0.504,dz=0.864, ox=1790,oz=1410;
for(let t=-350;t<=350;t+=20){
 const x=Math.round(ox+dx*t), z=Math.round(oz+dz*t);
 let row=[];
 for(let u=-14;u<=14;u+=2){const xx=Math.round(x-dz*u), zz=Math.round(z+dx*u);row.push(heights[zz*W+xx]+':'+nm(xx,zz).slice(0,8));}
 console.log(String(t).padStart(5),x,z,row.join(' '));
}
// height max in 5x5 around axis
console.log('--- profile max height / water count width 20 ---');
for(let t=-400;t<=400;t+=10){
 const x=Math.round(ox+dx*t), z=Math.round(oz+dz*t);
 let mx=-999, water=0, tops={};
 for(let u=-20;u<=20;u++)for(let v=-20;v<=20;v++){const xx=Math.round(x-dz*u+v),zz=Math.round(z+dx*u);const h=heights[zz*W+xx];if(h>mx)mx=h;if(nm(xx,zz)==='water')water++;}
 console.log(t, 'maxH',mx,'water',water);
}
