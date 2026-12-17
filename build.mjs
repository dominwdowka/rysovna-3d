import fs from 'node:fs';
const get=f=>fs.readFileSync(f,'utf8');
const code=['geometry','trace','render','app'].map(n=>get('src/'+n+'.js').replace(/^export \{.*?\};?$/gm,'')).join('\n');
const text=get('src/prompt.txt');
const parts=[get('lib/manifold.js').replace(/export default Module;/,''),'const wasm="'+fs.readFileSync('lib/manifold.wasm').toString('base64')+'";','const requestText='+JSON.stringify(text)+';',code];
const page=get('src/page.html').replace('/*STYLE*/',()=>get('src/ui.css')).replace('/*APP*/',()=>parts.join('\n').replace(/<\/script/gi,'<\\/script'));
fs.mkdirSync('dist',{recursive:true});
fs.writeFileSync('dist/index.html',page+'\n<!-- Manifold 4.0.0, Apache-2.0. Embedded WASM with JS export inlined.\n'+get('lib/LICENSE').replaceAll('--','- -')+'\n-->\n');
console.log('Built Rysovna 3D');
