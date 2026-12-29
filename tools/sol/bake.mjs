import {shade} from "./finish.mjs";
import {fileURLToPath} from 'node:url';
import * as T from 'three';
import {createCanvas,ImageData} from '@napi-rs/canvas';
import {createWebGL2Context, WebGL2RenderingContext} from 'webgl-node';
import {writeFileSync,mkdirSync} from 'node:fs';
import {textures} from './maps.mjs';
globalThis.WebGL2RenderingContext=WebGL2RenderingContext;
const {gl,canvas}=createWebGL2Context(8,8);
const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.04;
renderer.outputColorSpace=T.SRGBColorSpace;
const maps=await textures(renderer);
console.log('GL',gl.getParameter(gl.RENDERER),gl.getError());
const folder=fileURLToPath(new URL('../../assets/sol/',import.meta.url));
mkdirSync(folder,{recursive:true});
for(const k of (process.argv[2]||'850,1130,1450').split(',').map(Number)){
 for(const c of (process.argv[3]||'0,1').split(',').map(Number)){
  const artWidth=k===1450?4000:k===850?1024:1350;
  const outW=k===1450?4200:artWidth*1.5,outH=Math.round(outW*416/artWidth);
  const w=Math.round(outW*1.6),h=Math.round(outH*1.6);
  const tag=k+(c?'-couvert':'-soleil');
  console.time(tag);
  const result=shade(renderer,maps,k,c,artWidth,w,h);
  const error=gl.getError(); if(error)throw Error('WebGL '+error);
  const high=createCanvas(w,h),ctx=high.getContext('2d');
  ctx.putImageData(new ImageData(new Uint8ClampedArray(result.buffer),w,h),0,0);
  const final=createCanvas(outW,outH),q=final.getContext('2d');
  q.translate(0,outH);q.scale(1,-1);
  q.imageSmoothingEnabled=true;q.imageSmoothingQuality='high';
  q.drawImage(high,0,0,outW,outH);
  writeFileSync(folder+tag+'.webp',final.toBuffer('image/webp',95));
  console.timeEnd(tag);
 }
}
