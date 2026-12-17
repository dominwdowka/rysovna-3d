// A connected component and contour tracer for front-on drawings and masks.
function labels(mask,w,h,target=1){
  const n=w*h,ids=new Int32Array(n),q=new Int32Array(n),regions=[];
  for(let i=0;i<n;i++){
    if(mask[i]!==target||ids[i])continue;
    let id=regions.length+1,start=0,end=1,touch=false,x0=w,y0=h,x1=0,y1=0;
    ids[i]=id;q[0]=i;
    while(start<end){
      let j=q[start++],x=j%w,y=Math.floor(j/w);
      if(!x||!y||x===w-1||y===h-1)touch=true;
      x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);
      const put=k=>{if(!ids[k]&&mask[k]===target){ids[k]=id;q[end++]=k}};
      if(x)put(j-1);if(x<w-1)put(j+1);if(y)put(j-w);if(y<h-1)put(j+w)
    }
    regions.push({id,size:end,touch,x0,x1,y0,y1,area:(x1-x0+1)*(y1-y0+1)})
  }
  return {ids,regions}
}
function smoothMask(a,w,h,r,fill){
  let out=new Uint8Array(a.length),tmp=new Uint8Array(a.length);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let i=y*w+x;tmp[i]=1-fill;
    for(let d=Math.max(-x,-r);d<=r&&x+d<w;d++)if(a[i+d]===fill){tmp[i]=fill;break}
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let i=y*w+x;out[i]=1-fill;
    for(let d=Math.max(-y,-r);d<=r&&y+d<h;d++)if(tmp[i+d*w]===fill){out[i]=fill;break}
  }
  return out
}
function prepare(rgba,w,h,threshold,gap,point=null){
  const n=w*h,luma=new Uint8Array(n);
  let edgeSum=0,edgeCount=0;
  for(let i=0;i<n;i++){
    const a=rgba[i*4+3]/255;
    luma[i]=(rgba[4*i]*.25+rgba[4*i+1]*.6+rgba[4*i+2]*.15)*a+255*(1-a);
    if(i<w||i>=n-w||i%w===0||i%w===w-1){edgeSum+=luma[i];edgeCount++}
  }
  const dark=edgeSum/edgeCount<125;
  let mask=luma.map(v=>Number((dark?255-v:v)<threshold));
  if(gap)mask=smoothMask(smoothMask(mask,w,h,gap,1),w,h,gap,0);
  const hits=mask.reduce((s,v)=>s+v,0);
  if(hits<10||hits>.965*n)throw Error('Chybí kontrastní obrys. Uprav citlivost nebo obkresli tvar.');
  if(point!==null){
    const val=mask[point],r=labels(mask,w,h,val),pick=r.regions[r.ids[point]-1];
    if(!pick||pick.size<15||(!val&&pick.touch))throw Error('Klikni dovnitř uzavřené plochy. Případně zvětši spojení mezer.');
    return mask.map((v,i)=>Number(r.ids[i]===pick.id))
  }
  const {ids,regions}=labels(mask,w,h),main=regions.filter(r=>r.size>=12).sort((a,b)=>b.size-a.size)[0];
  if(!main)throw Error('Obrys je rozpojený. Zkus spojit mezery.');
  const largest=mask.map((v,i)=>Number(ids[i]===main.id));
  const white=labels(largest,w,h,0),inside=new Set(white.regions.filter(r=>!r.touch&&r.size>8).map(r=>r.id));
  let area=main.size;
  for(const r of white.regions)if(inside.has(r.id))area+=r.size;
  if(area<.002*n)throw Error('Obrys je příliš malý. Ořízni fotku blíž k dílu.');
  if(main.size>.44*area)return largest;
  const outer=largest.map((v,i)=>Number(v||inside.has(white.ids[i])));
  const islands=mask.map((v,i)=>Number(v&&outer[i]&&!largest[i]));
  const voids=labels(islands,w,h,0);
  const holes=new Set(voids.regions.filter(r=>!r.touch&&r.size>Math.max(14,.00045*area)).map(r=>r.id));
  if(!holes.size)return outer;
  return outer.map((v,i)=>Number(v&&!holes.has(voids.ids[i])))
}
function simplify(p,eps){
  const keep=new Uint8Array(p.length),stack=[[0,p.length-1]];
  keep[0]=keep[p.length-1]=1;
  while(stack.length){
    const [a,b]=stack.pop(),[x,y]=p[a],dx=p[b][0]-x,dy=p[b][1]-y,d=dx*dx+dy*dy||1;
    let max=eps*eps,id=-1;
    for(let i=a+1;i<b;i++){
      const ux=p[i][0]-x,uy=p[i][1]-y,t=Math.min(1,Math.max(0,(ux*dx+uy*dy)/d)),v=(ux-dx*t)**2+(uy-dy*t)**2;
      if(v>max){id=i;max=v}
    }
    if(id!==-1){keep[id]=1;stack.push([a,id],[id,b])}
  }
  return p.filter((_,i)=>keep[i])
}
function trace(mask,w,h,eps=1.5){
  const W=w+1,links=new Map(),add=(a,b)=>{if(!links.has(a))links.set(a,[]);links.get(a).push(b)};
  for(let i=0;i<mask.length;i++)if(mask[i]){
    const x=i%w,y=(i-x)/w,a=y*W+x;
    if(!y||!mask[i-w])add(a,a+1);
    if(x===w-1||!mask[i+1])add(a+1,a+1+W);
    if(y===h-1||!mask[i+w])add(a+1+W,a+W);
    if(!x||!mask[i-1])add(a+W,a)
  }
  const paths=[];
  for(let [start,arr] of links)while(arr.length){
    const pts=[];let j=start,s=0;
    do{
      const k=links.get(j).pop(),x=j%W,y=(j-x)/W;
      s+=x*Math.floor(k/W)-y*(k%W);pts.push([x,y]);j=k;
    }while(j!==start);
    if(Math.abs(s)<24)continue;
    // Start at an extreme corner, including on the reversed loop around holes.
    let first=0;
    for(let i=1;i<pts.length;i++)if(pts[i][0]+pts[i][1]<pts[first][0]+pts[first][1])first=i;
    const ring=simplify([...pts.slice(first),...pts.slice(0,first+1)],eps).slice(0,-1);
    if(ring.length>2)paths.push(ring)
  }
  if(!paths.length)throw Error('Nenašel jsem uzavřenou plochu. Zkus obrys nakreslit ručně.');
  if(paths.length>100||paths.flat().length>1800)throw Error('Příliš mnoho detailů. Vyber jednu plochu nebo zvyš vyhlazení.');
  return paths
}
function sketchPlan(raw,width,depth,plane,name){
  const pts=raw.flat(),xx=pts.map(p=>p[0]),yy=pts.map(p=>p[1]),x0=Math.min(...xx),x1=Math.max(...xx),y0=Math.min(...yy),y1=Math.max(...yy);
  const s=width/(x1-x0);
  if(!Number.isFinite(s)||!(s>0)||!(depth>0)||y1===y0||s*(y1-y0)>5000)throw Error('Zkontroluj rozměry a obrys.');
  return {name,depth,plane,paths:raw.map(path=>path.map(([x,y])=>[(x-x0)*s,(y1-y)*s]))}
}
export {trace,prepare,sketchPlan};
