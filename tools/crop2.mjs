import fs from 'node:fs'; import {PNG} from 'pngjs';
const src=PNG.sync.read(fs.readFileSync('map-preview.png'));
const x0=1720,z0=1400,w=340,h=400;
const dst=new PNG({width:w,height:h});
for(let z=0;z<h;z++)for(let x=0;x<w;x++){const si=((z0+z)*3000+(x0+x))*4,di=(z*w+x)*4;dst.data[di]=src.data[si];dst.data[di+1]=src.data[si+1];dst.data[di+2]=src.data[si+2];dst.data[di+3]=255;}
fs.writeFileSync('map-crossing.png',PNG.sync.write(dst));
// annotate grid? skip
