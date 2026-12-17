// Coordinates use mm. X right, Y backward, Z up.
const box=(x,y,z,a,b,c,cut=false)=>({type:"box",args:[x,y,z,a,b,c],cut});
const cyl=(axis,x,y,z,r,len,cut=false)=>({type:"cylinder"+axis,args:[x,y,z,r,len],cut});
const prism=(axis,start,end,points,cut=false)=>({type:"prism"+axis,args:[start,end,...points],cut});
const parts={
  1:{name:"Díl 1 · Výztuha",ops:[box(0,0,0,45,30,10),box(0,15,10,45,15,45),prism("X",15,30,[0,10,15,10,15,55,5,55])]},
  2:{name:"Díl 2 · Stupňovitá opěra",ops:[box(0,0,0,45,45,8),box(35,0,8,10,45,17),box(35,20,25,10,25,20),prism("Y",37,45,[0,8,35,8,35,45,0,14])]},
  3:{name:"Díl 3 · Úhelník",ops:[box(0,0,0,45,40,10),box(0,25,10,45,15,30),box(15,-1,-1,15,42,7,true)]},
  4:{name:"Díl 4 · Můstek",ops:[prism("Y",0,30,[0,0,10,0,10,5,30,5,30,0,40,0,40,25,30,25,25,20,25,10,0,10])]},
  6:{name:"Díl 6 · Vidlice",ops:[
    box(15,0,0,15,30,14),cyl("Z",15,15,0,15,14),box(30,0,0,15,30,20),box(45,0,0,18,30,12),
    cyl("Y",63,0,6,6,30),box(55,10,-1,16,10,15,true),cyl("Z",15,15,-1,10,16,true),cyl("Y",63,-1,6,4,32,true)]}
};
function checkPlan(plan){
  if(!plan||!Array.isArray(plan.ops)||!plan.ops.length||plan.ops.length>45)throw Error('Chybí platný seznam tvarů.');
  const ops=plan.ops.map((op,i)=>{
    const t=op?.type,a=op?.args;
    if(typeof t!=='string'||!/^(box|cylinder[XYZ]|prism[XYZ])$/.test(t)||!Array.isArray(a)||a.length>162||a.some(n=>!Number.isFinite(n)||Math.abs(n)>10000)||typeof op.cut!=='boolean'||(!i&&op.cut))throw Error('Neplatný postup modelování.');
    if(t==='box'?(a.length!==6||Math.min(...a.slice(3))<=0):t.startsWith('cylinder')?(a.length!==5||a[3]<=0||a[4]<=0):(a.length<8||a.length%2||a[0]>=a[1]))throw Error('Neplatné rozměry dílu.');
    return {type:t,cut:op.cut,args:a.slice()}
  });
  return {name:String(plan.name||'Vlastní díl').slice(0,60),note:String(plan.note||'').slice(0,400),ops}
}
function build(kernel,plan,segments=160){
  const {Manifold:M,CrossSection:C}=kernel,owned=[];
  const keep=obj=>(owned.push(obj),obj);
  function shape(op){
    const t=op.type,axis=t.slice(-1),a=op.args;
    if(t==='box')return keep(keep(M.cube(a.slice(3))).translate(a.slice(0,3)));
    let obj,shift;
    if(t.startsWith('cylinder')){
      obj=keep(M.cylinder(a[4],a[3],a[3],segments));shift=a.slice(0,3);
      if(axis==='X')obj=keep(obj.rotate([0,90,0]));
      if(axis==='Y')obj=keep(obj.rotate([-90,0,0]))
    }else{
      const poly=[];for(let i=2;i<a.length;i+=2)poly.push([a[i],a[i+1]]);
      obj=keep(keep(C.evenOdd([poly])).extrude(a[1]-a[0]));
      if(axis==='X'){obj=keep(obj.transform([0,1,0,0,0,0,1,0,1,0,0,0,0,0,0,1]));shift=[a[0],0,0]}
      if(axis==='Y'){obj=keep(obj.rotate([90,0,0]));shift=[0,a[1],0]}
      if(axis==='Z')shift=[0,0,a[0]]
    }
    return keep(obj.translate(shift))
  }
  try{
    let obj;
    if(plan.paths){
      const cross=keep(C.evenOdd(plan.paths));
      obj=keep(cross.extrude(plan.depth));
      if(plan.plane==='front')obj=keep(obj.rotate([90,0,0]))
    }else for(const op of checkPlan(plan).ops){
      const p=shape(op);
      obj=obj?keep(op.cut?obj.subtract(p):obj.add(p)):p;
      if(obj.numTri()>70000)throw Error('Příliš složité těleso.')
    }
    if(!obj||obj.status()!=='NoError'||!obj.numTri()||obj.volume()<1e-6)throw Error('Nevznikl uzavřený objem. Zkontroluj obrys.');
    const mesh=obj.getMesh(),bb=obj.boundingBox();
    const points=Array.from({length:mesh.vertProperties.length/mesh.numProp},(_,i)=>bb.min.map((m,j)=>mesh.vertProperties[i*mesh.numProp+j]-m));
    const tris=Array.from({length:mesh.triVerts.length/3},(_,i)=>Array.from(mesh.triVerts.subarray(3*i,3*i+3)));
    return {points,tris,dims:bb.max.map((x,i)=>x-bb.min[i]),volume:obj.volume()}
  }finally{for(let i=owned.length-1;i>=0;i--)owned[i].delete()}
}
const delta=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function normal(v){
  const a=delta(v[1],v[0]),b=delta(v[2],v[0]);
  const c=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],length=Math.hypot(...c)||1;
  return c.map(k=>k/length)
}
function resizeMesh(base,dims=base.dims){
  const ratio=dims.map((d,i)=>d/base.dims[i]),points=base.points.map(v=>v.map((q,j)=>q*ratio[j]));
  const edges=new Map(),faces=base.tris.map(indices=>{
    const v=indices.map(i=>points[i]),n=normal(v);
    indices.forEach((a,i)=>{
      let b=indices[(i+1)%3];if(a>b)[a,b]=[b,a];
      const key=a+':'+b;
      if(!edges.has(key))edges.set(key,{a:points[a],b:points[b],normals:[]});
      edges.get(key).normals.push(n)
    });
    return {v,n}
  });
  return {points,dims,faces,edges:[...edges.values()],volume:ratio.reduce((v,r)=>v*r,base.volume)}
}
function stl(model){
  const bytes=new ArrayBuffer(84+50*model.faces.length),v=new DataView(bytes);
  v.setUint32(80,model.faces.length,true);
  model.faces.forEach((f,i)=>[...f.n,...f.v.flat()].forEach((a,j)=>v.setFloat32(84+50*i+4*j,a,true)));
  return bytes
}
export {build,parts,resizeMesh,stl,checkPlan,dot};
