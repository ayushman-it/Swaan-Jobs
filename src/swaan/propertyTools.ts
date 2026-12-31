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
  if(columns*rows>500) throw new Error('Draft limit exceeded');
  const plots:DraftPlot[]=[];
  for(let row=0;row<rows;row++) for(let col=0;col<columns;col++) plots.push({number:plots.length+1,x:col*plotWidth,y:row*plotDepth,width:plotWidth,depth:plotDepth,areaSqFt:plotWidth*plotDepth*10.7639104167,status:'available'});
  return plots;
}
