import * as T from 'three';
// No mesh is added to the interaction scene. This camera matches the stationary painted room.
const focal=1050, eye=1.025, horizon=282, edge=584;
const back=eye*focal/(edge-horizon);
const mPerPixel=back/focal;
const scan=2.08;
const surfaceGL=`
varying vec3 clayPos;
uniform vec2 windowArea;

float hashStone(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float grain(vec2 p){
 vec2 i=floor(p),t=fract(p);t=t*t*(3.-2.*t);
 return mix(mix(hashStone(i),hashStone(i+vec2(1.,0.)),t.x),
            mix(hashStone(i+vec2(0.,1.)),hashStone(i+1.),t.x),t.y);
}
// The reveal, shutters and the top of the arch soften the shadow of the opening.
float archLight(vec2 p,vec2 aperture){
 float x=p.x-aperture.x-.42*p.y;
 float softness=.023+.028*p.y;
 float d=abs(x)-aperture.y;
 float above=max(.62*p.y-1.04,0.);
 d=max(d,length(vec2(x,above))-aperture.y);
 float sun=(1.-smoothstep(-softness,softness,d))*smoothstep(.21,.31,p.y*.62);
 float penumbra=1.-smoothstep(.0,.12,abs(d));
 sun*=1.-.14*penumbra;
 for(int j=0;j<3;j++){
  float edge=abs(x+aperture.y-.031-float(j)*.051);
  sun*=.43+.57*smoothstep(.004,.016+softness,edge);
 }
 // Foliage filtering some light on the jamb, on the floor plane only.
 float leaf=grain(p*vec2(20.,14.))*.61+grain(p*vec2(8.,6.))*.39;
 float fronds=smoothstep(.45,.72,leaf);
 sun*=1.-.75*fronds*smoothstep(aperture.y*.42,aperture.y,abs(x))*(1.-smoothstep(.62,1.53,p.y));
 return sun;
}
`;
const firedClay=`
 vec2 p=clayPos.xz;
 vec3 arh=texture2D(aoMap,vAoMapUv).rgb;
 float wear=smoothstep(.055,.24,length(texture2D(normalMap,vNormalMapUv).xy-.5));
 float joint=1.-smoothstep(.25,.49,arh.b);
 float dirt=clamp(joint*.70+(1.-arh.r)*.47,0.,1.);
 float patina=grain(p*3.13+1.)*.64+grain(p*12.7)*.36;
 float fire=grain(p*1.71)*.48+grain(p*8.73)*.52;
 float tint=hashStone(floor((vMapUv+.0008)*9.))-.5;
 diffuseColor.rgb*=vec3(1.45,1.92,2.35)*(1.+tint*.20+(patina-.5)*.25);
 diffuseColor.gb*=1.+.18*tint+.09*(fire-.5);
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.32,1.38,1.42)+.009,wear*(1.-joint));
 diffuseColor.rgb*=1.-.27*dirt;
 diffuseColor.rgb+=vec3(.005,.003,.001)*dirt;
`;
const agedGlaze=`
 roughnessFactor=clamp(.794*roughnessFactor+.18*(fire-.53)+.10*tint-.088*wear+.22*dirt,.33,.96);
`;
const sunMask=`
 float lightPort=archLight(p,windowArea);
 float outer=1.595+abs(windowArea.x)*2.2026;
 lightPort=max(lightPort,archLight(p,vec2(outer,.80)));
 lightPort=max(lightPort,archLight(p,vec2(-outer,.80)));
 float contact=1.-.67*exp(-max(0.,p.y)*19.)-.14*exp(-max(0.,p.y)*3.3);
 float bounce=exp(-pow((p.x-windowArea.x-.35*p.y)*.95,2.0))*.20;
 reflectedLight.indirectDiffuse*=contact*(1.+bounce);
 reflectedLight.indirectSpecular*=contact*(.42+.23*lightPort);
 reflectedLight.directDiffuse*=lightPort*contact;
 reflectedLight.directSpecular*=lightPort*contact*.63;
`;
export function makeFloor(renderer,maps,span,overcast,width){
 const room=new T.Scene();
 const cam=new T.PerspectiveCamera(2*Math.atan(500/focal)*180/Math.PI,width/1000,.3,9);
 cam.position.set(0,eye,back);
 cam.setViewOffset(width,1000,0,500-horizon+edge,width,1000-edge);
 cam.updateProjectionMatrix();
 const windowArea=new T.Vector2(-span*.227*mPerPixel,Math.min(534,span*.505)*mPerPixel*.5);
 const {map,normalMap,arh,environment}=maps;
 room.environment=environment.texture;
 const mat=new T.MeshStandardMaterial({
  map,normalMap,normalScale:new T.Vector2(.90,.90),aoMap:arh,aoMapIntensity:.80,
  roughness:1,roughnessMap:arh,metalness:0,displacementMap:arh,
  displacementScale:.018,displacementBias:-.0115,
  envMapIntensity:overcast?1.66:1.84
 });
 mat.onBeforeCompile=s=>{
  s.uniforms.windowArea={value:windowArea};
  s.vertexShader='varying vec3 clayPos;\n'+s.vertexShader.replace(
   '#include <displacementmap_vertex>',
   T.ShaderChunk.displacementmap_vertex.replace(').x',').b')+'\nclayPos=(modelMatrix*vec4(transformed,1.)).xyz;'
  );
  s.fragmentShader=surfaceGL+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+firedClay)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+agedGlaze)
   .replace('#include <aomap_fragment>','#include <aomap_fragment>\n'+sunMask);
 };
 // 9 tiles per survey. Preserve x and z texel density, independent of aspect.
 const across=width*mPerPixel*1.06,extent=2.58;
 const geo=new T.PlaneGeometry(across,extent,Math.ceil(across*130),340);
 geo.rotateX(-Math.PI/2);geo.translate(0,0,1.08);
 const pos=geo.attributes.position,tex=geo.attributes.uv;
 for(let i=0;i<pos.count;i++)tex.setXY(i,pos.getX(i)/scan+.535,-pos.getZ(i)/scan+.78);
 const tiles=new T.Mesh(geo,mat);
 tiles.receiveShadow=true;room.add(tiles);
 const sun=new T.DirectionalLight(overcast?0xdceaff:0xffdeb0,overcast?0.45:6.7);
 sun.position.set(-2.10,3.1,-4.0);sun.target.position.set(0,0,1.);
 sun.castShadow=true;
 const sc=sun.shadow.camera;
 Object.assign(sc,{left:-4.6,right:4.6,top:2.3,bottom:-2.3,near:.3,far:14});
 sun.shadow.mapSize.set(2048,1024);sun.shadow.normalBias=.004;sun.shadow.bias=-.00012;
 room.add(sun,sun.target);
 const bounce=new T.HemisphereLight(overcast?0xe6efff:0xfff2e7,0xb78473,overcast?2.00:1.78);
 room.add(bounce);
 // Invisible silhouettes participate only in shadow and depth passes.
 const blind=new T.MeshBasicMaterial({colorWrite:false,depthWrite:true});
 const occlude=(geo,x,y,z)=>{
  const m=new T.Mesh(geo,blind);m.renderOrder=20;m.position.set(x,y,z);
  m.castShadow=true;room.add(m);
 };
 const at=(x,y)=>[x*eye/(y-horizon),back-eye*focal/(y-horizon)];
 const deskW=Math.min(586,.451*span),deskX=.044*span,baseY=385+deskW*330/528;
 const scale=deskW/528*eye/(baseY-horizon);
 if(baseY>edge){
  for(const u of [54,467]){
   const [x,z]=at(deskX+deskW*u/528,baseY);
   const depth=Math.min(.55,z+.02);
   occlude(new T.BoxGeometry(82*scale,248*scale,depth),x,124*scale-.004,z-depth*.5);
  }
  const [x,z]=at(deskX+deskW*.50,baseY);
  occlude(new T.BoxGeometry(514*scale,87*scale,.52),x,209*scale,z-.26);
 }
 const [px,pz]=at(deskX-58,678);
 // Silhouette of the potted lemon tree, including the short trunk and canopy.
 occlude(new T.CylinderGeometry(.009,.013,.27,10),px,.324,pz);
 for(let i=0;i<64;i++){
   const a=2.39996*i,r=.173*Math.sqrt((i+.5)/64);
   const foliage=new T.SphereGeometry(.031+.014*Math.sin(i*3.17),7,5);
   foliage.scale(1,.42,.62);
   foliage.rotateZ(Math.cos(i*1.17));foliage.rotateY(a);
   occlude(foliage,px+Math.cos(a)*r,.51+.086*Math.sin(2.24*i),pz+Math.sin(a)*r);
 }
 occlude(new T.CylinderGeometry(.108,.068,.20,28),px,.092,pz-.012);
 return {room,cam,dispose(){
  geo.dispose();mat.dispose();sun.shadow.dispose();blind.dispose();
  room.children.forEach(m=>{if(m.material===blind)m.geometry.dispose()});
 }};
}
