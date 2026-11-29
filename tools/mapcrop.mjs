import fs from 'node:fs'; import { PNG } from 'pngjs';
const src=PNG.sync.read(fs.readFileSync('map-preview.png'));
function crop(x0,z0,w,h,out,scale=1){const dst=new PNG({width:Math.floor(w/scale),height:Math.floor(h/scale)});for(let z=0;z<dst.height;z++)for(let x=0;x<dst.width;x++){const si=((z0+z*scale)*src.width+(x0+x*scale))*4,di=(z*dst.width+x)*4;dst.data[di]=src.data[si];dst.data[di+1]=src.data[si+1];dst.data[di+2]=src.data[si+2];dst.data[di+3]=255;}fs.writeFileSync(out,PNG.sync.write(dst));}
crop(0,0,3000,3000,'map-full.png',6);
crop(1150,1150,1100,1100,'map-center.png',2);
crop(1300,1300,800,800,'map-bridge.png',2);
