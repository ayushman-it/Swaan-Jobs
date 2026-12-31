export type PropertyKind = 'office' | 'home' | 'flat' | 'plot' | 'commercial';
export type PropertyListing = {id:string; city:string; kind:PropertyKind; offer:'rent'|'sale'; price:number; photos:string[]; location:{lat:number;lon:number}; published:boolean};
export type PropertyFilter = {city:string; kind?:PropertyKind; offer:'rent'|'sale'; minPrice:number; maxPrice:number};
export function matchingProperties(list:readonly PropertyListing[], f:PropertyFilter) {
  if(!Number.isFinite(f.minPrice)||!Number.isFinite(f.maxPrice)||f.minPrice<0||f.maxPrice<f.minPrice) return [];
  return list.filter(p=>p.published && p.city.trim().toLowerCase()===f.city.trim().toLowerCase() && p.offer===f.offer && (!f.kind||p.kind===f.kind) && Number.isFinite(p.price) && p.price>=f.minPrice && p.price<=f.maxPrice);
}
// Draft-only layout in local metric coordinates, not cadastral or geographic boundaries.
// The input is a surveyed rectangular usable area, excluding roads/setbacks.
export type DraftPlot={number:number; x:number;y:number;width:number;depth:number;areaSqFt:number;status:'available'|'booked'|'sold'};
export function generateRectangularDraft(width:number,depth:number,plotWidth:number,plotDepth:number):DraftPlot[]{
  const values=[width,depth,plotWidth,plotDepth];
  if(values.some(v=>!Number.isFinite(v)||v<=0)) throw new Error('Positive finite dimensions required');
  const columns=Math.floor(width/plotWidth),rows=Math.floor(depth/plotDepth);
  if(!Number.isFinite(columns)||!Number.isFinite(rows)||columns<1||rows<1||columns*rows>500) throw new Error('Draft limit exceeded');
  const plots:DraftPlot[]=[];
  for(let row=0;row<rows;row++) for(let col=0;col<columns;col++) plots.push({number:plots.length+1,x:col*plotWidth,y:row*plotDepth,width:plotWidth,depth:plotDepth,areaSqFt:plotWidth*plotDepth*10.7639104167,status:'available'});
  return plots;
}

export type GeoPoint={lat:number;lon:number};
// Surveyed southwest origin and clockwise bearing from east. Approximation for small sites only.
export function geographicPlots(origin:GeoPoint,bearing:number,plots:DraftPlot[]){
 const cos=Math.cos(origin.lat*Math.PI/180),a=bearing*Math.PI/180;
 if(!Number.isFinite(bearing)||Math.abs(origin.lat)>80||Math.abs(origin.lon)>179||!Number.isFinite(origin.lat)||!Number.isFinite(origin.lon))throw new Error('Invalid surveyed origin');
 const point=(x:number,y:number)=>({lat:origin.lat+(y*Math.cos(a)-x*Math.sin(a))/111320,lon:origin.lon+(x*Math.cos(a)+y*Math.sin(a))/(111320*cos)});
 return plots.map(p=>({...p,corners:[point(p.x,p.y),point(p.x+p.width,p.y),point(p.x+p.width,p.y+p.depth),point(p.x,p.y+p.depth)]}));
}

export function validBoundary(points:GeoPoint[]):boolean{
 if(points.length<3||points.length>40||points.some(p=>!Number.isFinite(p.lat)||!Number.isFinite(p.lon)||Math.abs(p.lat)>80||Math.abs(p.lon)>179))return false;
 const a=points[0];if(points.some(p=>Math.hypot((p.lat-a.lat)*111320,(p.lon-a.lon)*111320*Math.cos(a.lat*Math.PI/180))>2000))return false;
 const cross=(a:GeoPoint,b:GeoPoint,c:GeoPoint)=>(b.lon-a.lon)*(c.lat-a.lat)-(b.lat-a.lat)*(c.lon-a.lon);
 let area=0;
 for(let i=0;i<points.length;i++){const b=points[(i+1)%points.length],a=points[i];if(a.lat===b.lat&&a.lon===b.lon)return false;area+=a.lon*b.lat-b.lon*a.lat;
 for(let j=i+2;j<points.length;j++){if(i===0&&j===points.length-1)continue;const c=points[j],d=points[(j+1)%points.length];if(cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0&&Math.max(Math.min(a.lon,b.lon),Math.min(c.lon,d.lon))<=Math.min(Math.max(a.lon,b.lon),Math.max(c.lon,d.lon))&&Math.max(Math.min(a.lat,b.lat),Math.min(c.lat,d.lat))<=Math.min(Math.max(a.lat,b.lat),Math.max(c.lat,d.lat)))return false;}}
 return Math.abs(area)>1e-12;
}
export function insideBoundary(p:GeoPoint,points:GeoPoint[]):boolean{
 let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const a=points[i],b=points[j];if((a.lat>p.lat)!==(b.lat>p.lat)&&p.lon<(b.lon-a.lon)*(p.lat-a.lat)/(b.lat-a.lat)+a.lon)inside=!inside;}return inside;
}
