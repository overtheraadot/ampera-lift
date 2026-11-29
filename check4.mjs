import fs from 'node:fs'; import zlib from 'node:zlib'; import nbt from 'prismarine-nbt';
const region=new URL('.world-src/map/Palembang/region/r.2.2.mca',import.meta.url).pathname;
const fd=fs.openSync(region,'r'); const head=Buffer.alloc(4096); fs.readSync(fd,head,0,4096,0);
const off=(head.readUInt32BE(0)>>>8)*4096; const hdr=Buffer.alloc(5); fs.readSync(fd,hdr,0,5,off);
const len=hdr.readUInt32BE(0); const data=Buffer.alloc(len-1); fs.readSync(fd,data,0,len-1,off+5);
const raw=hdr[4]===2?zlib.inflateSync(data):zlib.gunzipSync(data);
const v=nbt.simplify((await nbt.parse(raw)).parsed);
const hs=v.Heightmaps.WORLD_SURFACE;
function readHeightmap(longs,bits=9){const vals=new Int16Array(256);let bitPos=0;for(let i=0;i<256;i++){const longIdx=bitPos>>6;const offset=bitPos&63;const l=BigInt.asUintN(64,BigInt(longs[longIdx]??0));let vv=l>>BigInt(offset);if(offset+bits>64&&longIdx+1<longs.length){const l2=BigInt.asUintN(64,BigInt(longs[longIdx+1]));vv|=l2<<BigInt(64-offset);}vv&=(1n<<BigInt(bits))-1n;vals[i]=Number(vv)-64;bitPos+=bits;}return vals;}
const hm=readHeightmap(hs);
console.log(Array.from(hm.slice(0,32)));
// direct scan top
function getBlock(sections,x,y,z){const si=Math.floor(y/16);const sec=sections.find(s=>s.Y===si);if(!sec||!sec.block_states)return 'air';const pal=sec.block_states.palette;if(pal.length===1)return pal[0].Name.replace('minecraft:','');const bits=Math.max(4,Math.ceil(Math.log2(pal.length)));const per=Math.floor(64/bits);const idx=((((y%16)+16)%16))*256+z*16+x;const li=Math.floor(idx/per);const l=BigInt.asUintN(64,BigInt(sec.block_states.data[li]));return (pal[Number((l>>BigInt((idx%per)*bits))&((1n<<BigInt(bits))-1n))]?.Name??'air').replace('minecraft:','');}
for(let x=0;x<8;x++){let top=-64,name=''; for(let y=60;y>=-64;y--){const b=getBlock(v.sections,x,y,0); if(b!=='air'){top=y;name=b;break;}} console.log('col',x,'direct top',top,name,'hm',hm[x]);}
for (const x of [7,14,22,28]) { let top=-64,name=''; for(let y=319;y>=-64;y--){const b=getBlock(v.sections,x,y,0); if(b!=='air'){top=y;name=b;break;}} console.log('FULL col',x,'direct top',top,name,'hm',hm[x]); }
console.log('sections with blocks:');
for (const s of v.sections){ if(!s.block_states) continue; if(s.block_states.palette.length>1){console.log('SEC',s.Y,'pal',s.block_states.palette.length,'data',s.block_states.data.length,'minmax', s.block_states.data.slice(0,2));}}
function readHMpad(longs,bits=9){const vals=new Int16Array(256);const per=Math.floor(64/bits);for(let i=0;i<256;i++){const l=BigInt.asUintN(64,BigInt(longs[Math.floor(i/per)]??0));const off=(i%per)*bits;vals[i]=Number((l>>BigInt(off))&((1n<<BigInt(bits))-1n))-64;}return vals;}
const hp=readHMpad(hs); console.log('padded',Array.from(hp.slice(0,32)));
for (const x of [0,7,14,22,28]) console.log('col',x,'direct', (()=>{for(let y=319;y>=-64;y--){const b=getBlock(v.sections,x,y,0); if(b!=='air')return y+':'+b;}})()+ ' hm',hp[x]);
