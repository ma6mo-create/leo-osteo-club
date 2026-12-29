// Rebuild the cabinet's static PBR layers. Units in metres, linear lighting.
import * as T from 'three';
import {createWebGL2Context,WebGL2RenderingContext} from 'webgl-node';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import {loadImage,createCanvas,ImageData} from '@napi-rs/canvas';
import {writeFileSync,readFileSync} from 'node:fs';
globalThis.WebGL2RenderingContext=WebGL2RenderingContext;
const {gl,canvas}=createWebGL2Context(3000,2100,{alpha:true});
const r=new T.WebGLRenderer({canvas,context:gl,alpha:true});
r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.02;r.outputColorSpace=T.SRGBColorSpace;
r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
r.setClearColor(0,0);
const dest='../../assets/matiere/';
const data=readFileSync('../../assets/sol/lebombo_1k.hdr');
const rgbe=new RGBELoader().parse(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength));
// Presample the original room for the main scene, avoiding PMREM creation during a game.
function reflect(scale){
 const {width,height}=rgbe,w=width/scale,h=height/scale;
 const px=new Uint16Array(w*h*4);
 for(let i=0;i<w*h;i++){
  const o=(Math.floor(i/w)*width+i%w)*scale;
  for(let c=0;c<4;c++){
   let v=0;
   for(let x=0;x<scale;x++)for(let y=0;y<scale;y++)v+=T.DataUtils.fromHalfFloat(rgbe.data[(o+x+y*width)*4+c]);
   px[i*4+c]=T.DataUtils.toHalfFloat(v/(scale*scale));
  }
 }
 const hdr=new T.DataTexture(px,w,h,T.RGBAFormat,T.HalfFloatType);
 hdr.colorSpace=T.LinearSRGBColorSpace;hdr.flipY=true;hdr.minFilter=hdr.magFilter=T.LinearFilter;
 hdr.mapping=T.EquirectangularReflectionMapping;hdr.needsUpdate=true;
 const pm=new T.PMREMGenerator(r),result=pm.fromEquirectangular(hdr);
 hdr.dispose();pm.dispose();return result;
}
const probe=reflect(4);
const output=new Uint16Array(probe.width*probe.height*4);
r.readRenderTargetPixels(probe,0,0,probe.width,probe.height,output);
console.log('Reflection',probe.width,probe.height);
const packed=new Uint8Array(probe.width*probe.height*3);
let peak=0;
for(let i=0;i<output.length;i+=4)for(let k=0;k<3;k++){
 const v=T.DataUtils.fromHalfFloat(output[i+k]);peak=Math.max(peak,v);
 packed[(i/4)*3+k]=Math.min(255,Math.round(32*Math.log2(1+Math.max(0,v)*10)));
}
console.log('HDR max',peak,gl.getError());
writeFileSync(dest+'lebombo.pmrem',packed);probe.dispose();
const env=reflect(1);
const scene=new T.Scene();scene.environment=env.texture;
const key=new T.DirectionalLight('#ffdfb6',3.2);key.position.set(-2,2.5,1.45);
key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.normalBias=.0007;key.shadow.bias=-.00007;
Object.assign(key.shadow.camera,{left:-1.36,right:1.36,top:1.35,bottom:-1.35,near:.3,far:9});
scene.add(key,new T.HemisphereLight(0xfff2da,0xaf7052,.56));
async function pbr(id){
 const all=await Promise.all(['Diffuse','nor_gl','arm'].map(async (type,j)=>{
  const img=await loadImage('surfaces/'+id+'_'+type+'.jpg'),c=createCanvas(img.width,img.height),g=c.getContext('2d');
  g.drawImage(img,0,0);
  const map=new T.DataTexture(new Uint8Array(g.getImageData(0,0,img.width,img.height).data.buffer),img.width,img.height);
  map.colorSpace=j?T.NoColorSpace:T.SRGBColorSpace;
  map.minFilter=T.LinearMipMapLinearFilter;map.magFilter=T.LinearFilter;map.flipY=true;
  map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;map.anisotropy=Math.min(8,r.capabilities.getMaxAnisotropy());map.needsUpdate=true;
  return map;
 }));
 return {map:all[0],normalMap:all[1],aoMap:all[2],roughnessMap:all[2]};
}
function exportLayer(label,camera,width,height,ss){
 const w=width*ss,h=height*ss;r.setSize(w,h,false);
 r.render(scene,camera);
 const raw=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,raw);
 if(gl.getError())throw Error(label);
 const hi=createCanvas(w,h),hiCtx=hi.getContext('2d');
 hiCtx.putImageData(new ImageData(new Uint8ClampedArray(raw.buffer),w,h),0,0);
 const final=createCanvas(width,height),ctx=final.getContext('2d');
 ctx.translate(0,height);ctx.scale(1,-1);ctx.imageSmoothingQuality='high';ctx.drawImage(hi,0,0,width,height);
 writeFileSync(dest+label+'.webp',final.toBuffer('image/webp',95));
}
const plaster=new T.MeshStandardMaterial({...await pbr('white_stucco_02'),normalScale:new T.Vector2(1.1,1.1),roughness:1,envMapIntensity:.42});
const wall=new T.Mesh(new T.PlaneGeometry(1.8,1.8),plaster);
scene.add(wall);const front=new T.OrthographicCamera(-.9,.9,.9,-.9,.01,9);front.position.z=5;
key.position.set(-5.5,1.3,1.7);key.intensity=4.5;
exportLayer('stuc',front,1024,1024,2);scene.remove(wall);
const oak=await pbr('oak_veneer_01');
key.position.set(-2.3,2,1.15);key.intensity=2.8;
const wood=new T.MeshStandardMaterial({...oak,roughness:.82,normalScale:new T.Vector2(.74,.74),envMapIntensity:.52,color:0xe9b991});
const dark=wood.clone();dark.color.set(0x836458);
const mid=wood.clone();mid.color.set(0xc69975);
const gold=new T.MeshStandardMaterial({color:0xf6bb68,roughness:.29,metalness:.86,envMapIntensity:1.55});
function add(geo,mat,x,y,z){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;scene.add(m);return m}
function board(x,y,z,w,h,d,mat=wood,vertical=false,edge=.006){
 const g=new RoundedBoxGeometry(w,h,d,3,edge);
 const p=g.attributes.position,t=g.attributes.uv;
 for(let i=0;i<p.count;i++){
  const u=t.getX(i),v=t.getY(i),k=Math.floor(i*6/p.count);
  const a=(k<=1?d:w)*u,b=(k===2||k===3?d:h)*v;
  t.setXY(i,.5+x*.36+(vertical?a:b)/1.83,.3+z*.92+y*.7+(vertical?b:a)/1.83);
 }
 return add(g,mat,x,y,z);
}
for(let s of [-1,1]){
 const x=s*.624;
 board(x,.333,0,.241,.655,.588,dark,true);
 for(let i=-6;i<=6;i++){
  board(x+i*.0181,.343,.299,.0173,.625,.021,mid,true,.008);
 }
 board(x,.012,0,.226,.024,.57,dark,true);
 board(x,.032,0,.239,.009,.597,gold);
 board(x,.545,0,.237,.035,.598,mid,true);
}
board(0,.634,-.016,1.51,.211,.65,dark);
board(0,.526,.00,1.52,.018,.663,mid);
board(0,.733,-.002,1.534,.035,.687,mid);
for(let i=-1;i<=1;i++){
 const x=i*.502;
 board(x,.628,.308,.493,.164,.045,wood);
 board(x,.623,.329,.451,.118,.006,mid);
 for(let d of [-1,1]){
  board(x+d*.225,.623,.334,.008,.119,.009,wood,true);
  board(x,.623+d*.059,.334,.455,.008,.009,wood);
  const m=add(new T.CylinderGeometry(.012,.015,.03,32),gold,x+d*.066,.627,.349);m.rotation.x=Math.PI/2;
 }
 const h=add(new T.CylinderGeometry(.008,.008,.164,24),gold,x,.627,.364);h.rotation.z=Math.PI/2;
}
board(0,.764,0,1.57,.044,.72,wood,false,.013);
board(0,.738,0,1.555,.007,.708,gold);
const cam=new T.OrthographicCamera(-.8,.8,.516,-.516,.1,10);
cam.position.set(0,2.01,4.9);cam.lookAt(0,.385,0);
for(const [label,clouds] of [['bureau',false],['bureau-frais',true]]){
 key.color.set(clouds?0xe5efff:0xffe0bd);key.intensity=clouds?1.37:2.9;
 exportLayer(label,cam,1440,929,2);
}

