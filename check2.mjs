import fs from 'node:fs'; import zlib from 'node:zlib'; import nbt from 'prismarine-nbt';
const region=new URL('.world-src/map/Palembang/region/r.2.2.mca',import.meta.url).pathname;
const fd=fs.openSync(region,'r'); const head=Buffer.alloc(4096); fs.readSync(fd,head,0,4096,0);
let first=-1; for(let i=0;i<1024;i++){if(head.readUInt32BE(i*4)){first=i;break;}}
const off=(head.readUInt32BE(first*4)>>>8)*4096; const hdr=Buffer.alloc(5); fs.readSync(fd,hdr,0,5,off);
const len=hdr.readUInt32BE(0); const data=Buffer.alloc(len-1); fs.readSync(fd,data,0,len-1,off+5);
const raw=hdr[4]===2?zlib.inflateSync(data):zlib.gunzipSync(data);
const parsed=(await nbt.parse(raw)).parsed; const v=nbt.simplify(parsed);
console.log('DataVersion',v.DataVersion,'sections',v.sections.length,'Y',v.sections.map(s=>s.Y).join(','));
console.log('Heightmaps keys',Object.keys(v.Heightmaps));
const hs=v.Heightmaps.WORLD_SURFACE; console.log('type',typeof hs[0], hs.constructor.name,'len',hs.length, hs.slice(0,5));
console.log('first vals', v.Heightmaps.WORLD_SURFACE.slice(0,3));
const s=v.sections.find(s=>s.block_states&&s.block_states.palette.length>1);
console.log('sec',s.Y,'pal',s.block_states.palette.length,'data0',typeof s.block_states.data[0], s.block_states.data.slice(0,3));
function readHeightmap(longs,bits=9){const vals=new Uint16Array(256);let bitPos=0;for(let i=0;i<256;i++){const longIdx=bitPos>>6;const offset=bitPos&63;const l=BigInt.asUintN(64,BigInt(longs[longIdx]??0));let v=Number((l>>BigInt(offset))&((1n<<BigInt(bits))-1n));if(offset+bits>64&&longIdx+1<longs.length){const l2=BigInt.asUintN(64,BigInt(longs[longIdx+1]));v|=Number(l2&((1n<<BigInt(offset+bits-64))-1n))<<(64-offset);}vals[i]=v;bitPos+=bits;}return vals;}
const hm=readHeightmap(v.Heightmaps.WORLD_SURFACE); console.log('hm vals',Array.from(hm.slice(0,16)));
for (let y=80;y>=0;y--){const b=getBlock(v.sections,0,y,0); if(b!=='minecraft:air') {console.log('top at y',y,b); break;}}
console.log('sec1 palette',v.sections.find(s=>s.Y===1)?.block_states?.palette?.slice(0,10));
console.log('sec1 data len',v.sections.find(s=>s.Y===1)?.block_states?.data?.length,'pal',v.sections.find(s=>s.Y===1)?.block_states?.palette?.length);
function getBlock(sections,x,y,z){const si=Math.floor(y/16);const sec=sections.find(s=>s.Y===si);if(!sec||!sec.block_states)return 'minecraft:air';const pal=sec.block_states.palette;if(pal.length===1)return pal[0].Name;const bits=Math.max(4,Math.ceil(Math.log2(pal.length)));const per=Math.floor(64/bits);const idx=(y&15)*256+z*16+x;const li=Math.floor(idx/per);const data=sec.block_states.data;if(!data||li>=data.length)return 'minecraft:air';const l=BigInt.asUintN(64,BigInt(data[li]));const sub=Number((l>>BigInt((idx%per)*bits))&((1n<<BigInt(bits))-1n));return pal[sub]?.Name??'minecraft:air';}
for (const s of v.sections){ if(!s.block_states) continue; const names=s.block_states.palette.map(p=>p.Name.replace('minecraft:',''));
 if(s.block_states.palette.length>1 || names[0]!=='air') console.log('SEC',s.Y,'n',s.block_states.palette.length,'datalen',s.block_states.data?.length,'names',names.slice(0,8));
}
