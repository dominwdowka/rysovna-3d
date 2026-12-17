const tau=Math.PI*2,rad=Math.PI/180;
const palette=[[19,48,116,60,117,231,173,212,255],[45,52,66,134,148,169,223,230,241],[2,58,68,16,151,154,158,242,219],[119,53,23,236,120,54,255,215,150]];
const camera={front:[0,0],back:[180,0],top:[0,90],bottom:[0,-90],left:[-90,0],right:[90,0]};
const caption={front:'Nárys',top:'Půdorys',left:'Bokorys zleva',right:'Bokorys zprava',back:'Zezadu',bottom:'Zespodu',iso:'3D model',sheet:'Tři průměty'};
const format=n=>Number(n.toFixed(2)).toLocaleString('cs-CZ',{maximumFractionDigits:2});
function imageOf(model,ctx,C,V){
  const {x=0,y=0,w,h}=C,{mode='iso',yaw=-24,pitch=31,zoom=1,fast=false,mini=false,hidden=true,dims=true,color=0}=V;
  const solid=mode==='iso',ratio=solid&&fast?Math.min(1.3,850/w):Math.min(2.4,2140/w);
  const [ang,el]=camera[mode]||[yaw,pitch],a=ang*rad,b=el*rad,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
  const u=[ca,sa,0],v=[sa*sb,-ca*sb,-cb],n=[sa*cb,-ca*cb,sb];
  const sw=Math.round(w*ratio),sh=Math.round(h*ratio),size=sw*sh;
  if(sw<5||sh<5)return;
  const projected=new Map(),zbuf=new Float32Array(size).fill(-1e8);
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(const p of model.points){
    const U=dot(p,u),T=dot(p,v);
    projected.set(p,[U,T,dot(p,n)]);
    minX=Math.min(minX,U);maxX=Math.max(maxX,U);minY=Math.min(minY,T);maxY=Math.max(maxY,T)
  }
  const spanU=maxX-minX||1,spanV=maxY-minY||1;
  const scale=ratio*(V.fit||Math.min((solid?w*(mini?.91:.815):w-Math.max(88,.185*w))/spanU,(solid?h*(mini?.88:.76):h-Math.max(170,.25*h))/spanV,Math.min(w,h)*1.57/Math.max(...model.dims)))*zoom;
  const ox=sw/2-(minX+maxX)*scale/2,oy=sh*.5-(minY+maxY)*scale/2;
  for(const p of projected.values()){p[0]=p[0]*scale+ox;p[1]=p[1]*scale+oy}
  const image=solid?new ImageData(sw,sh):null;
  const lum=solid?new Uint8Array(size):null,normalCode=solid?new Int16Array(size):null;
  for(const f of model.faces){
    const nz=dot(f.n,n);
    if(nz<1e-8)continue;
    const nx=dot(f.n,u),ny=dot(f.n,v),code=(Math.round(nx*10)+10)*32+Math.round(ny*10)+11;
    const value=Math.min(249,Math.max(30,Math.round(96+72*Math.max(0,-.38*nx-.53*ny+.77*nz)-70*ny+19*Math.pow(Math.max(0,.35*nx-.28*ny+.89*nz),21)+14*Math.pow(1-nz,3))));
    const [A,B,D]=f.v.map(p=>projected.get(p)).sort((a,b)=>a[1]-b[1]);
    if(D[1]-A[1]<1e-7)continue;
    for(let i=Math.max(0,Math.ceil(A[1]));i<=Math.min(sh-1,D[1]);i++){
      const P=i<B[1]?A:B,Q=i<B[1]?B:D;
      const t=(i-A[1])/(D[1]-A[1]),j=(i-P[1])/(Q[1]-P[1]||1);
      let x0=A[0]+t*(D[0]-A[0]),x1=P[0]+j*(Q[0]-P[0]),z0=A[2]+t*(D[2]-A[2]),z1=P[2]+j*(Q[2]-P[2]);
      if(x0>x1){[x0,x1]=[x1,x0];[z0,z1]=[z1,z0]}
      const dz=(z1-z0)/(x1-x0||1);
      for(let xx=Math.max(0,Math.ceil(x0-1e-7)),id=i*sw+xx;xx<=Math.min(sw-1,x1+1e-7);xx++,id++){
        const d=z0+dz*(xx-x0);
        if(d>zbuf[id]){zbuf[id]=d;if(solid){lum[id]=value;normalCode[id]=code}}
      }
    }
  }
  ctx.save();ctx.translate(x,y);ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
  if(solid){
    const px=image.data,ramp=new Uint8ClampedArray(768),cols=palette[color]||palette[0];
    for(let i=0;i<256;i++){
      const j=i<139?0:3,t=j?(i-139)/116:i/139;
      for(let a=0;a<3;a++)ramp[i*3+a]=cols[j+a]*(1-t)+cols[j+3+a]*t
    }
    const steps=fast||mini?[3]:[3,9,21,45],stepSize=1/scale;
    for(let row=0;row<sh;row++)for(let xx=0,id=row*sw;xx<sw;xx++,id++){
      if(!lum[id])continue;
      let val=lum[id]+(sh*.5-row)*20/sh,z=zbuf[id],occluded=0;
      for(let d of steps){
        const dz=d*stepSize*1.1;
        if(xx>=d&&zbuf[id-d]>z+dz)occluded++;
        if(xx<sw-d&&zbuf[id+d]>z+dz)occluded++;
        if(zbuf[id-sw*d]>z+dz)occluded++;
        if(zbuf[id+sw*d]>z+dz)occluded++;
      }
      val*=1-.54*occluded/(4*steps.length);
      const c=normalCode[id];
      if(!lum[id-1]||!lum[id-sw]||!lum[id+1]||!lum[id+sw])val*=.65;
      else if(Math.abs(normalCode[id-1]-c)>140||Math.abs(normalCode[id-sw]-c)>140||Math.abs(normalCode[id-1]%32-c%32)>4||Math.abs(normalCode[id-sw]%32-c%32)>4)val*=.79;
      const p=3*Math.max(0,Math.min(255,Math.round(val)));
      px[id*4]=ramp[p];px[id*4+1]=ramp[p+1];px[id*4+2]=ramp[p+2];px[id*4+3]=255
    }
    const layer=document.createElement('canvas');layer.width=sw;layer.height=sh;
    layer.getContext('2d').putImageData(image,0,0);
    if(!mini&&!fast){ctx.shadowColor='rgba(25,49,101,.15)';ctx.shadowBlur=32;ctx.shadowOffsetY=16}
    ctx.drawImage(layer,0,0,w,h);
  }else{
    // Compare each projected feature edge with the nearest visible surface.
    const front=new Path2D(),back=new Path2D();
    // Keep the dash phase continuous across tessellated arcs and overlapping edges.
    function segment(visible,x,y,b,c){
      if(visible){front.moveTo(x,y);front.lineTo(b,c);return}
      if(!hidden)return;
      const vertical=Math.abs(c-y)>Math.abs(b-x);
      if(vertical?c<y:b<x){[x,b]=[b,x];[y,c]=[c,y]}
      const start=vertical?y:x,end=vertical?c:b;
      if(end-start<.00001)return;
      const period=mini?8:12,on=mini?4.6:6.8;
      for(let j=Math.floor(start/period)*period;j<end;j+=period){
        const i0=Math.max(start,j),i1=Math.min(end,j+on);
        if(i1<=i0)continue;
        const t0=(i0-start)/(end-start),t1=(i1-start)/(end-start);
        back.moveTo(x+(b-x)*t0,y+(c-y)*t0);back.lineTo(x+(b-x)*t1,y+(c-y)*t1)
      }
    }
    for(const edge of model.edges){
      const ns=edge.normals;
      if(ns.length===2&&dot(ns[0],ns[1])>.9848&&(dot(ns[0],n)>.000001)===(dot(ns[1],n)>.000001))continue;
      const A=projected.get(edge.a),B=projected.get(edge.b),dx=B[0]-A[0],dy=B[1]-A[1],dz=B[2]-A[2],len=Math.hypot(dx,dy);
      if(len<.002)continue;
      const num=Math.max(1,Math.ceil(len/1.5));let last=-1,from=0;
      for(let i=0;i<=num;i++){
        const t=(i+.5)/num,xx=Math.round(A[0]+dx*t),yy=Math.round(A[1]+dy*t),index=xx+yy*sw;
        const d=A[2]+dz*t+1.6/scale;
        const vis=i===num?2:(xx<0||xx>=sw||yy<0||yy>=sh||zbuf[index]<=d||zbuf[index+1]<=d||zbuf[index-1]<=d||zbuf[index-sw]<=d||zbuf[index+sw]<=d?1:0);
        if(vis===last)continue;
        if(i){
          segment(last,(A[0]+dx*from)/ratio,(A[1]+dy*from)/ratio,(A[0]+dx*i/num)/ratio,(A[1]+dy*i/num)/ratio)
        }
        from=i/num;last=vis
      }
    }
    ctx.lineJoin='round';ctx.lineCap='round';
    if(hidden){ctx.strokeStyle='#657994';ctx.lineWidth=mini?1:1.25;ctx.stroke(back)}
    ctx.setLineDash([]);ctx.strokeStyle='#142943';ctx.lineWidth=mini?1.55:2.1;ctx.stroke(front);
    if(dims){
      const l=w/2-spanU*scale/ratio/2,r=w-l,t=h/2-spanV*scale/ratio/2,f=h-t;
      ctx.fillStyle=ctx.strokeStyle='#3458c8';ctx.lineWidth=.95;ctx.lineCap='butt';
      ctx.font='500 '+(mini?12:14)+'px Segoe UI, sans-serif';ctx.textAlign='center';
      function dimension(l,r,t,val){
        ctx.beginPath();ctx.moveTo(l,t-4);ctx.lineTo(l,t-26);ctx.moveTo(r,t-4);ctx.lineTo(r,t-26);
        ctx.moveTo(l,t-20);ctx.lineTo(r,t-20);ctx.stroke();
        for(const [x,d] of [[l,1],[r,-1]]){
          const a=Math.min(7,(r-l)/3);
          ctx.beginPath();ctx.moveTo(x,t-20);ctx.lineTo(x+d*a,t-22);ctx.lineTo(x+d*a,t-18);ctx.fill()
        }
        ctx.fillText(format(val),(l+r)/2,t-26)
      }
      dimension(l,r,t,spanU);ctx.save();ctx.rotate(-Math.PI/2);dimension(-f,-t,l,spanV);ctx.restore()
    }
  }
  ctx.restore()
}
function drawView(canvas,model,V){
  const W=canvas.clientWidth,H=canvas.clientHeight;if(!W||!H||!model)return;
  const k=Math.min(devicePixelRatio<1.6?1.6:devicePixelRatio,2,3000/W);
  const w=Math.round(W*k),h=Math.round(H*k);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const ctx=canvas.getContext('2d');ctx.setTransform(w/W,0,0,h/H,0,0);ctx.clearRect(0,0,W,H);
  if(V.mode!=='sheet')imageOf(model,ctx,{w:W,h:H},V);
  else{
    const [X,Y,Z]=model.dims,stacked=W<530;
    const f=stacked?Math.min((W-50)/Math.max(X,Y),(H-225)/(2*Z+Y)):Math.min((W-120)/(X+Y),(H-202)/(Y+Z));
    const s=Math.max(.001,f),x1=stacked?W/2:(W-Y*s-62)/2,x2=(W+X*s+62)/2,y1=stacked?40+Z*s/2:(H-Y*s-49)/2+7;
    const yFirst=stacked?y1+49:y1;
    const views=[['front',x1,yFirst,X*s,Z*s],['left',stacked?x1:x2,stacked?H-24-Z*s/2:y1,Y*s,Z*s],['top',x1,yFirst+(Z+Y)*s/2+57,X*s,Y*s]];
    for(const [mode,x,y,w,h] of views){
      imageOf(model,ctx,{x:x-w/2-9,y:y-h/2-8,w:w+18,h:h+16},{...V,mode,mini:true,fit:s,zoom:1,dims:false});
      ctx.fillStyle='#44556d';ctx.font='600 14px Segoe UI,sans-serif';ctx.textAlign='center';ctx.fillText(caption[mode],x,y-h/2-17)
    }
    if(!stacked)imageOf(model,ctx,{x:x2-Y*s/2-7,y:views[2][2]-Y*s/2,w:Y*s+14,h:Y*s},{mode:'iso',color:V.color,mini:true})
  }
}
export {imageOf,drawView,caption,format};
