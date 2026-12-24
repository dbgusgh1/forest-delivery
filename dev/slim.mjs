import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {dequantize,weld,simplify,quantize,prune,dedup} from '@gltf-transform/functions';import {MeshoptSimplifier} from 'meshoptimizer';import fs from 'fs';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS),out={};await MeshoptSimplifier.ready;
const tri=d=>d.getRoot().listNodes().reduce((s,n)=>s+(n.getMesh()?.listPrimitives().reduce((a,p)=>a+(p.getIndices()?.getCount()??p.getAttribute('POSITION').getCount())/3,0)||0),0);
for(const c of ['c001','c019','c029','c025']){const d=await io.read('dev/'+c+'.glb');const a=tri(d);
 if(c=='c001'){for(const n of d.getRoot().listNodes())console.log(n.getName(),n.getMesh()?'mesh '+n.getMesh().listPrimitives().map(p=>p.listSemantics()+' '+p.getMaterial()?.getName()):'',n.getTranslation().map(x=>+x.toFixed(2)).join());console.log(d.getRoot().listAnimations().map(x=>x.getName()+x.listChannels().length))}
 await d.transform(dequantize(),weld(),simplify({simplifier:MeshoptSimplifier,ratio:9000/a,error:.02}),prune(),dedup(),quantize());
 const b=await io.writeBinary(d);console.log(c,a,'->',tri(d),b.length);out[c]=Buffer.from(b).toString('base64')}
fs.writeFileSync('game/chars.js','// 체육친구들 캐릭터 4명 (덩크·바둑·삐약·개굴). 가볍게 줄인 GLB를 글자로 담았습니다.\nexport const CHARS = '+JSON.stringify(out)+';\n');
