import M from './lib/manifold.js';
import {parts,build,stl,resizeMesh,checkPlan} from './src/geometry.js';
import {trace,prepare,sketchPlan} from './src/trace.js';
import assert from 'node:assert/strict';
const kernel=await M();kernel.setup();
function verify(plan,dims,vol){
  const mesh=resizeMesh(build(kernel,plan));
  assert.deepEqual(mesh.dims.map(v=>+v.toFixed(5)),dims);
  assert(Math.abs(mesh.volume-vol)<.25,JSON.stringify([mesh.volume,vol]));
  assert(mesh.edges.every(e=>e.normals.length===2));
  assert.equal(stl(mesh).byteLength,84+50*mesh.faces.length);
  console.log(plan.name,mesh.dims,mesh.volume.toFixed(2),'mm3');
}
verify(parts[1],[45,30,55],52312.5);
verify(parts[2],[45,45,45],34870);
verify(parts[3],[45,40,40],34650);
verify(parts[4],[40,30,25],15375);
verify(parts[6],[69,30,20],21495.44);
const data=new Uint8ClampedArray(200*200*4).fill(255);
for(let x=10;x<190;x++)for(let y=10;y<160;y++){
  if(x===10||x===189||y===10||y===159||(x>=60&&x<100&&y>=60&&y<100&&(x===60||x===99||y===60||y===99)))data.fill(0,4*(x+y*200),4*(x+y*200)+3)
}
for(const inverse of [false,true]){
 const input=inverse?data.map((v,i)=>i%4===3?v:255-v):data;
 const paths=trace(prepare(input,200,200,160,1),200,200);
 assert.equal(paths.length,2);
 verify(sketchPlan(paths,180,10,'top','Profil s otvorem'),[180,150,10],(180*150-38*38)*10);
 verify(sketchPlan(paths,90,15,'front','Nárys'),[90,15,75],(90*75-19*19)*15)
}
assert.throws(()=>checkPlan({ops:[{type:'box',args:[0,0,0,0,0,0],cut:false}]}));
assert.throws(()=>prepare(new Uint8Array(1600),20,20,160,0));
console.log('OK');
