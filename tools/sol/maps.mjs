import {fileURLToPath} from 'node:url';
// Offline, using the same Three revision as the game. All lengths in metres.
import * as T from 'three';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import {readFileSync as read} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname,join} from 'node:path';
const require=createRequire(import.meta.url);
const base=join(dirname(require.resolve('three')),'../examples/jsm/libs/basis/');
const root=fileURLToPath(new URL('../../assets/sol/',import.meta.url));
export async function textures(renderer){
 const mod={exports:{}};
 Function('module','exports','__dirname','__filename','require',read(base+'basis_transcoder.js','utf8'))(mod,mod.exports,base,base+'basis_transcoder.js',require);
 const basis=await mod.exports({wasmBinary:read(base+'basis_transcoder.wasm')});
 basis.initializeBasis();
 function load(name,srgb=false){
  const k=new basis.KTX2File(new Uint8Array(read(root+name+'.ktx2')));
  if(!k.isValid()||!k.startTranscoding())throw Error(name);
  const mips=[];
  for(let i=0;i<k.getLevels();i++){
   const data=new Uint8Array(k.getImageTranscodedSizeInBytes(i,0,0,13));
   if(!k.transcodeImage(data,i,0,0,13,0,-1,-1)) throw Error('KTX2 '+name);
   mips.push({data,width:Math.max(1,k.getWidth()>>i),height:Math.max(1,k.getHeight()>>i)});
  }
  k.close();k.delete();
  if(mips.length!==12||mips[0].width!==2048||mips[0].height!==2048)throw Error('Mipmaps '+name);
  const map=new T.DataTexture(mips[0].data,2048,2048);
  map.mipmaps=mips;
  map.generateMipmaps=false;
  map.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  map.needsUpdate=true;
  return map;
 }
 const buffer=read(root+'lebombo_1k.hdr');
 const inRGBE=new RGBELoader().parse(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength));
 const hdr=new T.DataTexture(inRGBE.data,inRGBE.width,inRGBE.height,T.RGBAFormat,inRGBE.type);
 hdr.mapping=T.EquirectangularReflectionMapping;
 hdr.minFilter=hdr.magFilter=T.LinearFilter;
 hdr.flipY=true;hdr.colorSpace=T.LinearSRGBColorSpace;hdr.needsUpdate=true;
 const pmrem=new T.PMREMGenerator(renderer);
 const environment=pmrem.fromEquirectangular(hdr);
 hdr.dispose();pmrem.dispose();
 const map=load('terre',true),normalMap=load('normale'),arh=load('relief');
 console.log('PBR 2048 / 12 mipmaps / anisotropy',map.anisotropy,'HDR',inRGBE.width,inRGBE.height);
 return {map,normalMap,arh,environment};
}
