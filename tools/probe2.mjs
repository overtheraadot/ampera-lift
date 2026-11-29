import fs from 'node:fs';
const W=3000;
const heights=new Int16Array(fs.readFileSync('public/world/terrain.bin').buffer.slice(0));
const surf=new Uint16Array(fs.readFileSync('public/world/surface.bin').buffer.slice(0));
const palette=JSON.parse(fs.readFileSync('public/world/palette.json','utf8'));
const nm=(x,z)=>palette[surf[z*W+x]].replace('minecraft:','');
// look at rows crossing river near x 1750-2000, z 1450-1700
for(let z=1500;z<=1680;z+=10){let row=[];for(let x=1750;x<=2000;x+=10){const h=heights[z*W+x];const n=nm(x,z);row.push(h+':'+n.slice(0,7));}console.log('z',z,row.join(' '));}
