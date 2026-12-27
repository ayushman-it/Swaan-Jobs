// Rasterize the two swan contours of the supplied monochrome wordmark.
const fs = require('node:fs');
const {PNG} = require('pngjs');
const svg=fs.readFileSync('assets/swaan/8afe1830213f0a22.svg','utf8');
const paths=svg.match(/ d="([^"]+)"/)[1].split('M');
const edges=[];
for(const contour of [paths[1],paths.at(-1)]){
  let x,y,x0,y0;
  for(const [,op,args] of ('M'+contour).matchAll(/([MLZHV])([^MLZHV]*)/g)){
    const [a,b]=args.trim().split(/\s+/).map(Number);
    if(op==='M'){x=x0=a;y=y0=b;continue;}
    const u=op==='Z'?x0:op==='V'?x:a,v=op==='Z'?y0:op==='H'?y:op==='V'?a:b;
    if(y!==v)edges.push([x,y,u,v]);
    x=u;y=v;
  }
}
for(const [size,part,suffix] of [[64,.79,'64'],[180,.73,'180'],[192,.74,'192'],[512,.74,'512'],[512,.60,'maskable']]){
  const img=new PNG({width:size,height:size});img.data.fill(255);
  const scale=size*part/51.871;
  for(let row=0;row<size;row++){
    const coverage=new Float32Array(size);
    for(let sub=0;sub<8;sub++){
      const line=(row+(sub+.5)/8-size/2)/scale+25.9355;
      const hits=edges.filter(([x,y,u,v])=>(y>line)!==(v>line))
        .map(([x,y,u,v])=>size/2+scale*(x+(u-x)*(line-y)/(v-y)-25.1613)).sort((a,b)=>a-b);
      for(let i=0;i<hits.length;i+=2)for(let col=Math.floor(hits[i]);col<hits[i+1];col++)
        coverage[col]+=(Math.min(col+1,hits[i+1])-Math.max(col,hits[i]))/8;
    }
    for(let col=0;col<size;col++)for(let c=0;c<3;c++)
      img.data[(row*size+col)*4+c]=Math.round(255*(1-coverage[col]));
  }
  fs.writeFileSync('public/pwa/swaan-'+suffix+'.png',PNG.sync.write(img));
}
