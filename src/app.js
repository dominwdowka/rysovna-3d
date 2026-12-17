const $=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)];
const glyphs={
 help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 5 2c-1.6 1-2 1.4-2 3m0 3h.01"/>',
 download:'M4 15v4h16v-4M12 3v12m-5-5 5 5 5-5',
 upload:'M4 15v4h16v-4M12 15V4m-5 5 5-5 5 5',
 cube:'M12 2 3 7v10l9 5 9-5V7L12 2ZM3 7l9 5 9-5M12 12v10',
 pen:'M4 16 16 4q2-2 4 0t0 4L8 20l-5 1 1-5Zm10-10 4 4M4 16l4 4',
 edit:'M14 5l5 5M3 21l5-1L21 7l-4-4L4 16l-1 5Z',
 chev:'M6 9l6 6 6-6',reset:'M4 5v6h6M4 11a8 8 0 1 1 1 6',
 shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5l-8-3ZM8 12l3 3 5-6',
 panes:'M3 3h10v9H3ZM17 3h4v9h-4ZM3 16h10v5H3Z',
 play:'M6 4v16l13-8-13-8Z',pause:'M8 5v14M16 5v14',minus:'M5 12h14',plus:'M5 12h14M12 5v14',
 fit:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
 mouse:'<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>',
 close:'M6 6l12 12M6 18 18 6',image:'M3 4h18v16H3ZM4 17l6-6 4 4 2-2 5 5M16 8h.1',
 save:'M4 3h13l4 4v14H3V3ZM8 3v6h8V3M7 21v-7h10v7'
};
function icon(k){
  const d=glyphs[k];
  return '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85" fill="none" stroke-linecap="round" stroke-linejoin="round" width="19" height="19" aria-hidden="true">'+(d.startsWith('<')?d:'<path d="'+d+'"/>')+'</svg>'
}
all('[data-i]').forEach(i=>i.innerHTML=icon(i.dataset.i));
const cv=$('#scene'),inputs=all('.measurements input'),modal=$('#importer'),preview=$('#preview'),method=$('#method'),message=$('#message');
let model,base,plan,school,source=null,spin=false,hold=null,raf=0,toastId,lastSpin=0,sourceEdit=null;
const view={mode:'iso',yaw:-25,pitch:29,zoom:1,dims:true,hidden:true,color:0};
const bound=(x,a,b)=>Math.max(a,Math.min(x,b));
function toast(msg){
  const t=$('#toast');t.hidden=false;t.textContent=msg;clearTimeout(toastId);toastId=setTimeout(()=>t.hidden=true,4500)
}
function axes(){
  const c=$('#axes').getContext('2d');c.clearRect(0,0,168,168);
  let a=view.yaw*rad,b=view.pitch*rad;
  const ux=[Math.cos(a),Math.sin(a),0],uy=[Math.sin(a)*Math.sin(b),-Math.cos(a)*Math.sin(b),-Math.cos(b)];
  for(let i=0;i<3;i++){
    if(Math.hypot(ux[i],uy[i])<.17)continue;
    c.lineWidth=3.5;c.fillStyle=c.strokeStyle=['#cf4f50','#058365','#255de4'][i];c.beginPath();c.moveTo(84,84);c.lineTo(84+ux[i]*54,84+uy[i]*54);c.stroke();
    c.font='600 25px Segoe UI';c.textAlign='center';c.textBaseline='middle';c.fillText('XYZ'[i],84+ux[i]*71,84+uy[i]*71)
  }
}
function draw(){
  if(raf)return;
  raf=requestAnimationFrame(now=>{
    raf=0;
    if(spin&&lastSpin)view.yaw+=Math.min(100,now-lastSpin)*.026;
    lastSpin=now;
    drawView(cv,model,{...view,fast:!!hold||spin});axes();if(spin)draw()
  })
}
function rotate(on){
  spin=on;lastSpin=0;$('#spin').innerHTML=icon(on?'pause':'play');$('#spin').setAttribute('aria-label',on?'Zastavit':'Spustit otáčení');$('#spin').classList.toggle('active',on);draw()
}
function reset(){view.yaw=-25;view.pitch=29;view.zoom=1;rotate(false)}
function choose(mode){
  rotate(false);view.mode=mode;view.zoom=1;
  const iso=mode==='iso',sheet=mode==='sheet',side=['left','right','back','bottom'].includes(mode);
  $('#sideMenu').hidePopover?.();$('#side span').textContent=side?caption[mode]:'Bokorys';
  $('#side').classList.toggle('active',side);
  for(const el of all('[data-view]')){
    const yes=mode===el.dataset.view;el.classList.toggle('active',yes);el.setAttribute('aria-pressed',String(yes))
  }
  $('#stage').classList.toggle('iso',iso);$('.workspace').classList.toggle('sheet',sheet);
  for(let sel of ['#spin','#paint','#axes'])$(sel).hidden=!iso;
  $('.settings').hidden=iso;$('#dims').parentElement.hidden=sheet;$('.floating').hidden=sheet;
  $('#hint').innerHTML=iso?icon('mouse')+'Tažením otáčej · Kolečkem přibližuj':icon('panes')+caption[mode];
  cv.setAttribute('aria-label',caption[mode]+' · '+plan.name);draw()
}
function reflect(ds){
  model=resizeMesh(base,ds);
  inputs.forEach((v,i)=>v.value=Number(ds[i].toFixed(4)));
  $('#size').textContent=ds.map(format).join(' × ')+' mm';draw()
}
function load(p,id=null,ds=null,edit=null){
  const fresh=build(kernel,p);
  if(!ds)ds=fresh.dims;
  if(!Array.isArray(ds)||ds.length!==3||!ds.every(x=>Number.isFinite(x)&&x>=.005&&x<=10000))throw Error('Zkontroluj rozměry.');
  plan=p;base=fresh;school=id;sourceEdit=edit;
  $('#part-name').textContent=p.name;$('#notice').textContent=p.note||'';$('#notice').hidden=!p.note;
  $('#edit').hidden=!edit;
  for(let el of all('#parts button')){el.classList.toggle('active',+el.dataset.part===id);el.setAttribute('aria-pressed',String(+el.dataset.part===id))}
  reflect(ds);reset();choose('iso')
}
function restoreInputs(){inputs.forEach((v,i)=>v.value=Number(model.dims[i].toFixed(4)))}
inputs.forEach((el,i)=>el.onchange=()=>{
  const n=el.valueAsNumber;
  const ds=model.dims.map((d,j)=>i===j?n:$('#lock').checked?d*n/model.dims[i]:d);
  if(ds.every(d=>Number.isFinite(d)&&d>=.01&&d<=10000))reflect(ds);
  else{restoreInputs();toast('Zadej rozměr od 0,01 do 10 000 mm.')}
});
$('#restore').onclick=()=>reflect(base.dims);
$('#help').onclick=()=>$('#guide').showModal();$('#export').onclick=()=>$('#exporter').showModal();
all('[data-close]').forEach(el=>el.onclick=()=>el.closest('dialog').close());
all('[data-view]').forEach(el=>el.onclick=()=>choose(el.dataset.view));
$('#sideMenu').addEventListener('beforetoggle',e=>{
  if(e.newState==='open'){const b=$('#side').getBoundingClientRect();$('#sideMenu').style.cssText='top:'+(b.bottom+7)+'px;left:'+bound(b.x,6,innerWidth-190)+'px'}
});
all('[data-color]').forEach(el=>el.onclick=()=>{
  all('[data-color]').forEach(btn=>btn.classList.toggle('active',btn===el));view.color=+el.dataset.color;draw()
});
$('#hide').onchange=e=>{view.hidden=e.target.checked;draw()};
$('#dims').onchange=e=>{view.dims=e.target.checked;draw()};
$('#spin').onclick=()=>rotate(!spin);$('#fit').onclick=reset;
function zoom(f){view.zoom=bound(view.zoom*f,.25,4);draw()}
$('#plus').onclick=()=>zoom(1.16);$('#minus').onclick=()=>zoom(1/1.16);
cv.onwheel=e=>{if(view.mode!=='sheet'&&!e.ctrlKey){e.preventDefault();zoom(e.deltaY<0?1.09:1/1.09)}};
cv.onpointerdown=e=>{
  if(view.mode!=='iso'||e.button!==0||hold)return;
  rotate(false);hold={id:e.pointerId,x:e.clientX,y:e.clientY,a:view.yaw,b:view.pitch};cv.setPointerCapture(e.pointerId)
};
cv.onpointermove=e=>{
  if(hold?.id!==e.pointerId)return;view.yaw=hold.a-(e.clientX-hold.x)*.42;view.pitch=bound(hold.b+(e.clientY-hold.y)*.4,-90,90);draw()
};
cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=e=>{if(hold?.id===e.pointerId){hold=null;draw()}};
cv.onkeydown=e=>{
  if(view.mode!=='iso'||!e.key.startsWith('Arrow'))return;e.preventDefault();rotate(false);
  if(e.key==='ArrowRight')view.yaw-=7;if(e.key==='ArrowLeft')view.yaw+=7;
  view.pitch=bound(view.pitch+(e.key==='ArrowUp'?7:e.key==='ArrowDown'?-7:0),-90,90);draw()
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)rotate(false)});
function sendFile(blob,ext){
  const a=document.createElement('a'),url=URL.createObjectURL(blob);
  a.href=url;a.download=plan.name.replace(/[^\p{L}\p{N}-]+/gu,'-')+'.'+ext;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),20000)
}
all('[data-format]').forEach(el=>el.onclick=()=>{
  const f=el.dataset.format;$('#exporter').close();
  if(f==='stl')return sendFile(new Blob([stl(model)],{type:'model/stl'}),'stl');
  if(f==='json')return sendFile(new Blob([JSON.stringify({version:1,plan,ds:model.dims})],{type:'application/json'}),'json');
  const img=document.createElement('canvas');img.width=2200;img.height=1500;
  Object.defineProperties(img,{clientWidth:{value:1100},clientHeight:{value:750}});
  drawView(img,model,{...view,mode:f==='sheet'?'sheet':view.mode,zoom:1});
  const c=img.getContext('2d');c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='destination-over';c.fillStyle='#fff';c.fillRect(0,0,img.width,img.height);
  img.toBlob(blob=>sendFile(blob,'png'))
});
function loadJSON(input){
  const payload=JSON.parse(input.replace(/^```(?:json)?\s*/i,'').replace(/\s*```\s*$/,''));
  let p=payload.plan||payload;
  if(p.paths){
    if(!Array.isArray(p.paths)||!p.paths.length||p.paths.length>100||p.paths.flat().length>1800||p.paths.some(a=>!Array.isArray(a)||a.length<3||a.some(b=>!Array.isArray(b)||b.length!==2||b.some(n=>!Number.isFinite(n)||Math.abs(n)>10000)))||!Number.isFinite(p.depth)||p.depth<.01||p.depth>10000)throw Error('Neplatný obrys.');
    p={name:String(p.name||'Profil').slice(0,60),paths:p.paths,depth:p.depth,plane:p.plane==='front'?'front':'top'}
  }else p=checkPlan(p);
  load(p,null,payload.ds);modal.close()
}
let original=null,paths=[],manual=[[]],picked=null,sourceName='',isLocal=false,ctrl=null;
const pc=preview.getContext('2d'),methods={
  auto:'Modrá plocha se vysune do prostoru. Funguje pro jeden uzavřený pohled bez kót.',
  area:'Klikni na uzavřenou plochu, kterou chceš vysunout. U okótovaného dílu můžeš plochu i obkreslit.',
  manual:'Klikáním vyznač rohy. Dalším obrysem uvnitř vytvoříš otvor. Shift zarovná nový bod.',
  template:'Vyber odpovídající školní díl. Použijí se uložené rozměry předlohy, které můžeš potom měnit.',
  ai:'Pro návrh z prostorového výkresu s kótami. Rozměry a odhadnuté části vždy ověř.'
};
function redrawPreview(){
  const kind=method.value,w=preview.width,h=preview.height;message.textContent='';paths=[];
  const baseImage=source;
  pc.fillStyle='white';pc.fillRect(0,0,w,h);
  if(baseImage)pc.drawImage(baseImage,0,0,w,h);
  else{
    pc.fillStyle='#b8c6df';
    for(let i=10;i<w;i+=20)for(let j=10;j<h;j+=20)pc.fillRect(i-1,j-1,2,2)
  }
  if(kind==='auto'||kind==='area'){
    if(kind==='area'&&picked===null)return;
    try{paths=trace(prepare(original.data,w,h,+$('#threshold').value,+$('#gap').value,kind==='area'?picked:null),w,h,+$('#smooth').value)}
    catch(e){message.textContent=e.message;return}
  }else if(kind==='manual')paths=manual.filter(p=>p.length>2);
  else return;
  const lw=Math.max(1,w/390);
  pc.beginPath();pc.lineWidth=lw;pc.strokeStyle='#2757ea';pc.fillStyle='rgba(65,118,255,.32)';
  for(const ring of kind==='manual'?manual:paths){
    ring.forEach(([x,y],i)=>i?pc.lineTo(x,y):pc.moveTo(x,y));if(ring.length>2)pc.closePath()
  }
  pc.fill('evenodd');pc.stroke();
  if(kind==='manual'){
    pc.fillStyle='#2757ea';
    for(const [x,y] of manual.flat()){pc.beginPath();pc.arc(x,y,lw*2.7,0,tau);pc.fill()}
  }
}
function changeMethod(){
  const t=method.value,m=t==='manual',ai=t==='ai';
  $('.tools').hidden=!m;$('#filters').hidden=m;$('#params').hidden=ai||t==='template';
  $('#agent').hidden=!ai;$('#selectedPart').hidden=t!=='template';$('#methodHelp').textContent=methods[t];
  $('#consent').hidden=!isLocal;
  $('#agentInfo').textContent=isLocal?'Obrázek se po odsouhlasení zpracuje přes tvůj účet Codex a využije jeho limit.':'Zkopíruj zadání a spolu s obrázkem jej vlož do Codexu. Výsledný JSON vlož přes Ctrl + V zpět do Rýsovny. Pro přímý převod slouží verze pro Windows.';
  $('#create').textContent=ai?(isLocal?'Vytvořit v Codexu':'Kopírovat zadání'):'Vytvořit model';
  redrawPreview()
}
method.onchange=changeMethod;
for(const el of all('#filters input'))el.oninput=redrawPreview;
function previewPoint(e){
  const rect=preview.getBoundingClientRect(),s=Math.min(rect.width/preview.width,rect.height/preview.height);
  return [bound(Math.round((e.clientX-rect.x-rect.width/2)/s+preview.width/2),0,preview.width-1),bound(Math.round((e.clientY-rect.y-rect.height/2)/s+preview.height/2),0,preview.height-1)]
}
preview.onclick=e=>{
  let [x,y]=previewPoint(e);
  if(method.value==='manual'){
    const a=manual.at(-1),q=a.at(-1);
    if(q&&e.shiftKey){if(Math.abs(x-q[0])>Math.abs(y-q[1]))y=q[1];else x=q[0]}
    if(!q||Math.hypot(q[0]-x,q[1]-y)>2)a.push([x,y])
  }else if(['auto','area'].includes(method.value)){
    picked=y*preview.width+x;method.value='area';changeMethod();return
  }
  redrawPreview()
};
$('#undo').onclick=()=>{if(!manual.at(-1).length&&manual.length>1)manual.pop();manual.at(-1).pop();redrawPreview()};
$('#erase').onclick=()=>{manual=[[]];redrawPreview()};
$('#hole').onclick=()=>{if(manual.at(-1).length>=3)manual.push([]);else message.textContent='Nejdřív vyznač alespoň tři body.'};
function startEdit(img,name,id=null,restore=null){
  rotate(false);source=img;sourceName=name||'Můj náčrt';picked=restore?.picked??null;manual=structuredClone(restore?.manual||[[]]);
  preview.width=img?.width||760;preview.height=img?.height||570;
  $('#methodLabel').hidden=!img;$('#importTitle').textContent=img?'Převod výkresu':'Vlastní náčrt';
  if(img){
    pc.drawImage(img,0,0);original=pc.getImageData(0,0,img.width,img.height)
  }
  for(const [key,val] of Object.entries(restore?.fields||{threshold:160,gap:1,smooth:1.4,width:60,depth:10,plane:'top',template:String(id||6)}))$('#'+key).value=val;
  $('#allow').checked=false;method.value=restore?.method||(img?(id?'template':'auto'):'manual');changeMethod();modal.showModal()
}
$('#edit').onclick=()=>startEdit(sourceEdit.img,sourceEdit.name,null,sourceEdit);
$('#new').onclick=()=>startEdit(null);
$('#drop').onclick=()=>$('#file').click();
$('#file').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(file)await accept(file)};
const asPNG=canvas=>new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
async function accept(file){
  try{
    if(!file||file.size>25*1024*1024)throw Error('Vyber obrázek do 25 MB.');
    if(/\.json$/i.test(file.name)||file.type==='application/json'){if(file.size>500000)throw Error('Příliš velký projekt.');loadJSON(await file.text());return}
    if(!/^image\/(png|jpeg|webp|bmp)$/i.test(file.type))throw Error('Podporované formáty jsou PNG, JPG, WebP, BMP a projekt JSON.');
    const bmp=await createImageBitmap(file),img=document.createElement('canvas');
    const scale=Math.min(1,1500/Math.max(bmp.width,bmp.height));
    img.width=Math.max(1,Math.round(bmp.width*scale));img.height=Math.max(1,Math.round(bmp.height*scale));
    const c=img.getContext('2d');c.fillStyle='white';c.fillRect(0,0,img.width,img.height);c.drawImage(bmp,0,0,img.width,img.height);bmp.close();
    const id=Number(file.name.match(/d[ií]l[ _.-]*0*([12346])(?:\D|$)/i)?.[1])||guessPart(img);
    startEdit(img,file.name.replace(/\.[^.]*$/,'').slice(0,65),id)
  }catch(e){if(modal.open)message.textContent=e.message;else toast(e.message||'Soubor se nepodařilo načíst.')}
}
function guessPart(img){
  // Match shape landmarks of the school example, not the lettering of a dimension.
  const w=img.width,h=img.height,buf=img.getContext('2d').getImageData(0,0,w,h).data;
  let l=w,r=0,t=h,b=0,count=0;
  for(let i=0;i<w*h;i++)if(buf[i*4+1]<110){const x=i%w,y=Math.floor(i/w);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);count++}
  if(count>.38*w*h||count<60||(r-l)/(b-t)<1.9||(r-l)/(b-t)>2.65)return null;
  const points=[[298,570],[296,813],[640,615],[642,454],[420,525],[856,516],[850,266],[852,392],[1165,479],[1170,604],[1546,435],[1544,574],[1543,865],[1840,691],[1962,805],[2092,723],[1022,904],[910,631],[697,954]];
  let hits=0;
  for(const [px,py] of points){
    const U=Math.round(l+(px-110)/2335*(r-l)),V=Math.round(t+(py-55)/977*(b-t));
    const R=Math.max(2,Math.round((r-l)*.013));
    let found=false;
    for(let y=V-R;y<=V+R&&!found;y++)for(let x=U-R;x<=U+R;x++)if(buf[4*(y*w+x)+1]<120){found=true;break}
    hits+=Number(found)
  }
  return hits>=16?6:null
}
document.addEventListener('paste',e=>{
  const file=Array.from(e.clipboardData.files)[0];if(file){e.preventDefault();accept(file);return}
  const text=e.clipboardData.getData('text/plain').trim();if(text.startsWith('{')||text.startsWith('```')){
    e.preventDefault();try{if(text.length>500000)throw Error();loadJSON(text)}
    catch{if(modal.open)message.textContent='Vlož platný JSON s modelem.';else toast('Neplatná data projektu.')}
  }
});
for(const k of ['dragenter','dragover'])document.addEventListener(k,e=>{e.preventDefault();if(!modal.open)document.body.classList.add('over')});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('over')});
document.addEventListener('drop',e=>{e.preventDefault();document.body.classList.remove('over');if(e.dataTransfer.files[0])accept(e.dataTransfer.files[0])});
function editState(){
  return {img:source,method:method.value,manual:structuredClone(manual),picked,name:sourceName,fields:Object.fromEntries(['threshold','gap','smooth','width','depth','plane','template'].map(key=>[key,$('#'+key).value]))}
}
modal.onclose=()=>{ctrl?.abort();ctrl=null;$('#allow').checked=false};
$('#create').onclick=async()=>{
  message.textContent='';const action=method.value;
  try{
    const state=editState();
    if(action==='template'){
      const id=+$('#template').value;load(parts[id],id,null,state)
    }else if(action==='ai'){
      if(!isLocal){
        try{await navigator.clipboard.writeText(requestText);$('#methodHelp').textContent='Zkopírováno. Přidej zadání a stejný obrázek do Codexu. Sem pak vlož JSON.'}
        catch{window.prompt('Zkopíruj toto zadání',requestText)}return
      }
      if(!$('#allow').checked)throw Error('Potvrď odeslání obrázku do Codexu.');
      ctrl=new AbortController();const signal=ctrl.signal;
      $('#create').disabled=true;$('#create').textContent='Zpracovávám výkres…';method.disabled=true;
      const response=await fetch('/model',{method:'POST',headers:{'Content-Type':'image/png','X-Rysovna':'model'},body:await asPNG(source),signal});
      const data=await response.json();if(!response.ok)throw Error(data.error||'Převod selhal.');
      if(signal.aborted)return;
      const result=checkPlan(data);result.note='Návrh z Codexu. Ověř rozměry. '+result.note;load(result,null,null,state)
    }else{
      if(!paths.length)throw Error('Vyber uzavřenou plochu nebo vyznač alespoň tři body.');
      if(!$('#width').checkValidity()||!$('#depth').checkValidity())throw Error('Zadej délku a tloušťku od 0,1 do 2 000 mm.');
      const result=sketchPlan(paths,+$('#width').value,+$('#depth').value,$('#plane').value,sourceName);
      load(result,null,null,state)
    }
    modal.close()
  }catch(e){if(e.name!=='AbortError')message.textContent=e.message||'Neplatná geometrie.'}
  finally{if(action==='ai'&&isLocal){method.disabled=false;$('#create').disabled=false;$('#create').textContent='Vytvořit v Codexu'}}
};
let kernel;
async function init(){
  kernel=await Module({wasmBinary:Uint8Array.from(atob(wasm),c=>c.charCodeAt(0))});kernel.setup();
  for(const [id,p] of Object.entries(parts)){
    const el=document.createElement('button');el.setAttribute('aria-label',p.name);el.title=p.name;el.dataset.part=id;
    const c=document.createElement('canvas');c.width=128;c.height=110;el.append(c,'Díl '+id);$('#parts').append(el);
    imageOf(resizeMesh(build(kernel,p,64)),c.getContext('2d'),{w:128,h:110},{mini:true,color:1,yaw:id==='3'?32:-26});
    el.onclick=()=>load(p,Number(id))
  }
  load(parts[6],6);$('#loading').hidden=true;new ResizeObserver(draw).observe(cv);
  if(location.hostname==='127.0.0.1'&&location.protocol==='http:'){
    try{const res=await fetch('/status');if(res.ok&& (await res.json()).codex===true){isLocal=true;$('#local span').textContent='Codex je k dispozici na tomto počítači'}}catch{}
  }
}
init().catch(err=>{$('#loading').textContent='Model se nenačetl. Otevři aplikaci v aktuálním Chromu nebo Edge.';console.error(err)});

