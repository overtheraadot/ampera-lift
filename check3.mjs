import fs from 'node:fs'; import zlib from 'node:zlib'; import nbt from 'prismarine-nbt';
const region=new URL('.world-src/map/Palembang/region/r.2.2.mca',import.meta.url).pathname;
const fd=fs.openSync(region,'r'); const head=Buffer.alloc(4096); fs.readSync(fd,head,0,4096,0);
const off=(head.readUInt32BE(0)>>>8)*4096; const hdr=Buffer.alloc(5); fs.readSync(fd,hdr,0,5,off);
const len=hdr.readUInt32BE(0); const data=Buffer.alloc(len-1); fs.readSync(fd,data,0,len-1,off+5);
const raw=hdr[4]===2?zlib.inflateSync(data):zlib.gunzipSync(data);
const v=nbt.simplify((await nbt.parse(raw)).parsed);
const hs=v.Heightmaps.WORLD_SURFACE;
console.log('hs len',hs.length,'first',hs[0]);
function readHeightmap(longs,bits=9){const vals=new Uint16Array(256);let bitPos=0;for(let i=0;i<256;i++){const longIdx=bitPos>>6;const offset=bitPos&63;const l=BigInt.asUintN(64,BigInt(longs[longIdx]??0));let vv=Number((l>>BigInt(offset))&((1n<<BigInt(bits))-1n));if(offset+bits>64&&longIdx+1<longs.length){const l2=BigInt.asUintN(64,BigInt(longs[longIdx+1]));vv+=Number(l2&((1n<<BigInt(offset+bits-64))-1n))*2**(64-offset);}vals[i]=vv-64;bitPos+=bits;}return vals;}
console.log(Array.from(readHeightmap(hs).slice(0,20)));
