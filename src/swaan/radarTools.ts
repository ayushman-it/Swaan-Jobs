export const RADAR_RADII=[1,5,10,25] as const;
export type NearbyCandidate={
  owner:string;
  profileId:number;
  name:string;
  title:string;
  lat:number;
  lon:number;
  distanceKm:number;
  score:number;
};
export type Point={lat:number;lon:number};
export type Pin={id:number;title:string;company:string;pay?:string;lat?:number|null;lon?:number|null};
export function distanceKm(a:Point,b:Point){
  const r=Math.PI/180;
  const h=Math.sin((a.lat-b.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((a.lon-b.lon)*r/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(1,h)));
}
export const titleKey=(text:string)=>text.trim().toLowerCase();
export function filterPins(jobs:Pin[],title:string,km:number,anchor:Point,selected:string[]=[],custom:string[]=[]){
  const term=titleKey(title);
  const choices=new Set(selected.map(titleKey));
  const words=custom.map(titleKey).filter(t=>t&&choices.has(t));
  return jobs.filter(p=>(choices.size?choices.has(titleKey(p.title))||words.some(w=>titleKey(p.title).includes(w)):titleKey(p.title).includes(term))&&(!km||
    (p.lat!=null&&p.lon!=null&&distanceKm(anchor,{lat:p.lat,lon:p.lon})<=km)));
}
export function compactPay(pay?:string){
  if(!pay)return 'Pay not listed';
  return pay.replace(/\b\d{1,3}(,\d{2,3})+\b/g,v=>{
    const n=Number(v.replaceAll(',',''));
    return n>=1000?Number((n/1000).toFixed(1))+'k':String(n);
  }).replace(/\s*\/\s*(month|mo)\b/i,'/mo').replace(/\s*\/\s*shift/i,'/shift');
}
export type Box={left:number;top:number};
export const pinWidth=96,pinHeight=36;
// Keep visible labels apart while leaving the coordinate at the actual job site.
export function positionLabel(x:number,y:number,width:number,height:number,placed:Box[]){
  const fit=(v:number,max:number)=>Math.max(4,Math.min(max,v));
  let best={left:x-pinWidth/2,top:y-pinHeight-10},score=Infinity;
  for(const dy of [-44,8,-86,50,-128,92,-170,134]){
    for(const dx of [-48,8,-104,54,-150,110,-206]){
      const left=fit(x+dx,width-pinWidth-4),top=fit(y+dy,height-pinHeight-4);
      const overlaps=placed.filter(p=>Math.abs(left-p.left)<pinWidth+5&&Math.abs(top-p.top)<pinHeight+5).length;
      const cost=1000*overlaps+Math.hypot(x-left-pinWidth/2,y-top-pinHeight/2)+(dy>0?6:0);
      if(cost<score){best={left,top};score=cost;}
    }
  }
  placed.push(best);
  return best;
}
