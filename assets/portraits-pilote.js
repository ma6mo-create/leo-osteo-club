// Portrait study • Léo and Alex only. The original, invisible mesh remains
// authoritative for every collision, target, contact distance and joint.
export function portraitStudy(T,base,renderer){
 const V=(...xyz)=>new T.Vector3(...xyz);
 const clamp=x=>Math.min(1,Math.max(0,x));
 const smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)};
 const bell=(a,b,c)=>Math.exp(-(((a-b)/c)**2));
 const P=base.attributes.position;
 const eligible=i=>P.getY(i)>1.554&&Math.abs(P.getX(i))<.122;
 // Subdivide only the head. Single-edge strips on the neck close the seam.
 let layout;
 function topology(){
  if(layout)return layout;
  const ids=new Map(),edges=[],tris=[],adj=Array.from({length:P.count},()=>new Set());
  function edge(a,b,c){
   if(!eligible(a)||!eligible(b))return -1;
   adj[a].add(b);adj[b].add(a);
   const k=Math.min(a,b)*P.count+Math.max(a,b);
   if(ids.has(k)){const i=ids.get(k);edges[i-P.count][3]=c;return i}
   const id=P.count+edges.length;edges.push([a,b,c,c]);ids.set(k,id);return id;
  }
  const t=base.index.array;
  for(let i=0;i<t.length;i+=3){
   const a=t[i],b=t[i+1],c=t[i+2],x=edge(a,b,c),y=edge(b,c,a),z=edge(c,a,b);
   if(x>=0&&y>=0&&z>=0)tris.push(a,x,z,x,b,y,z,y,c,x,y,z);
   else if(x>=0)tris.push(a,x,c,x,b,c);
   else if(y>=0)tris.push(b,y,a,y,c,a);
   else if(z>=0)tris.push(c,z,b,z,a,b);
   else tris.push(a,b,c);
  }
  layout={edges,tris,adj};return layout;
 }
 function densify(g){
  const {edges,tris,adj}=topology(),out=new T.BufferGeometry();
  out.setIndex(tris);
  const N=P.count;
  for(const [name,attr] of Object.entries(g.attributes)){
   if(name==='normal')continue;
   const d=attr.itemSize,src=attr.array,v=new src.constructor((N+edges.length)*d);v.set(src);
   if(name==='position'){
    for(let i=0;i<N;i++){
     if(adj[i].size<3)continue;
     const w=.43*smooth(1.562,1.602,P.getY(i))*(1-.59*bell(P.getY(i),1.686,.009));
     for(let q=0;q<3;q++){
      let total=0;for(const j of adj[i])total+=src[j*d+q];
      v[i*d+q]+=w*(total/adj[i].size-src[i*d+q]);
     }
    }
   }
   if(name!=='skinIndex'&&name!=='skinWeight'){
    for(let j=0;j<edges.length;j++){
     const [a,b,c,f]=edges[j],w=name==='position'?.125:0;
     for(let q=0;q<d;q++)v[(N+j)*d+q]=(.5-w)*(src[a*d+q]+src[b*d+q])+w*(src[c*d+q]+src[f*d+q]);
    }
   }
   out.setAttribute(name,new T.BufferAttribute(v,d,attr.normalized));
  }
  const {skinIndex:ids,skinWeight:weights}=out.attributes;
  for(let i=0;i<edges.length;i++){
   const sums=new Map();
   for(let h=0;h<2;h++)for(let k=0;k<4;k++){
    const j=edges[i][h]*4+k,b=ids.array[j],w=weights.array[j];
    if(w>0)sums.set(b,(sums.get(b)||0)+w);
   }
   const top=[...sums].sort((a,b)=>b[1]-a[1]).slice(0,4);
   const sum=top.reduce((p,c)=>p+c[1],0);
   for(let k=0;k<top.length;k++){
    ids.array[(N+i)*4+k]=top[k][0];weights.array[(N+i)*4+k]=top[k][1]/sum;
   }
  }
  out.computeVertexNormals();return out;
 }
 function sculpt(src,id){
  const g=src.clone(),dst=g.attributes.position,uv=g.attributes.portrait,leo=!id;
  for(let i=0;i<P.count;i++){
   const x=P.getX(i),y=P.getY(i),z=P.getZ(i),a=Math.abs(x),s=x<0?-1:1;
   let X=dst.getX(i),Y=dst.getY(i),Z=dst.getZ(i);
   if(y<1.53||a>.113)continue;
   // Work in millimetres on anatomical regions of the bind pose.
   const A=a*1000,B=y*1000,F=smooth(.064,.135,z),side=smooth(.04,.087,z);
   const patch=(u,v,w,h)=>bell(A,u,w)*bell(B,v,h);
   const brow=patch(31,1705,25,11),bridge=patch(0,1670,10,26),tip=patch(0,1647,13,12);
   const malar=patch(43,1657,24,17),socket=patch(32,1686,19,10);
   const jaw=patch(47,1598,26,34),chin=patch(0,1583,28,21),lip=patch(0,1614,21,10);
   const wing=patch(14,1640,8,7),temple=patch(65,1715,18,24);
   const nasolabial=patch(20+.31*(1636-B),1628,3.8,14);
   const ear=patch(80,1656,10,30)*(1-smooth(.063,.093,z));
   const nostril=patch(9,1637,4.2,3.3);
   let dx=0,dy=0,dz=0;
   if(leo){
    dx=2.1*jaw+1.32*malar-1.6*temple-.55*wing+.88*chin-.87*socket;
    dy=-.82*chin-.55*tip-1.37*brow+.48*malar;
    dz=1.14*brow+1.3*bridge-1.7*tip+1.4*malar+2.7*chin+.95*lip-1.25*patch(37,1624,16,19);
   }else{
    dx=1.24*jaw+1.64*malar-.84*temple+.9*wing+.54*lip-.50*socket;
    dy=1.4*chin+.35*tip-.45*brow+.66*malar;
    dz=.65*brow-2.7*bridge-5.3*tip+1.34*malar+.9*chin+2.4*lip+1.25*patch(26,1627,15,12);
   }
   // The original orbit fits the eyeball. Only reshape the mobile margins.
   const lid=patch(31,1685,15,7.8)*smooth(.139,.15,z);
   dy+=lid*(B<1685?-2.52:1.28)+s*(.65*brow+.35*malar-.45*lip);
   dy+=.64*patch(43,1686,7,5);
   dz+=.56*lid-.65*nasolabial-.84*nostril+.50*wing-.66*patch(0,1626,3,7);
   X+=(s*dx*side*smooth(0,12,A)-s*.7*ear+.54*tip*F)*.001;
   Y+=(dy*F-.68*ear)*.001;Z+=.001*(dz*F+.55*ear);
   dst.setXYZ(i,X,Y,Z);
   // Correct the atlas for the depth of the orbit and the turn of the cheek.
   if(uv.getZ(i)>0){
    const u=uv.getX(i)*1254,v=uv.getY(i)*1254;
    const orbit=patch(31,1686,22,12);
    const inner=patch(14,1694,11,11);
    const offset=-1.15*orbit-6.75*patch(30,1705,31,16)+.13*patch(0,1615,23,11);
    let vv=v+offset;
    if(B>1672&&B<1701){
     const eyeY=leo?174:166;
     const eyeline=B>1685?eyeY-8.5:eyeY+9.7;
     const w=smooth(12,21,A)*(1-smooth(41,49,A))*bell(B,1685,7.4);
     vv=vv*(1-w)+eyeline*w;
    }
    const turn=smooth(46,73,A)*smooth(.06,.125,z);
    uv.setZ(i,uv.getZ(i)*(1.-.86*smooth(.135,.091,z)*smooth(.035,.06,a)));uv.setXY(i,(u+s*(8.2*turn-1.2*inner-1.1*orbit))/1254,vv/1254);
   }
  }
  g.computeVertexNormals();return g;
 }


 // The original atlas already has some directional shading baked into it.
 // Compress its broad contrast before adding moving light, pores and stubble.
 function faceMaterial(mat){
  const skin=mat.clone();
  skin.customProgramCacheKey=()=> 'portrait-study-4';
  skin.onBeforeCompile=(s,r)=>{
   mat.onBeforeCompile(s,r);
   s.fragmentShader=s.fragmentShader.replace('vec3 mixed=mix(skin,pigmentColor*1.06,weight);',`
    bool leo=uPerson<.5;
    float lum=dot(pigmentColor,vec3(.2126,.7152,.0722));
    vec3 neutral=leo?vec3(.40,.201,.128):vec3(.199,.09,.056);
    float cheek=smoothstep(.072,.129,z)*(1.-smoothstep(1.722,1.758,y));
    float orbit=exp(-pow(abs(a-.031)/.023,2.)-pow(abs(y-1.686)/.012,2.));
    float brow=exp(-pow(abs(a-.033)/.022,2.)-pow(abs(y-1.705)/.005,2.));
    vec3 tone=pow(max(.002*vec3(1.),pigmentColor),vec3(.92))*(leo?.78:.67);
    tone=mix(tone,neutral,.17*smoothstep(.07,.38,lum));
    tone+=neutral*(.14*orbit+.019*brow);
    float beardLine=1.615+smoothstep(.028,.062,a)*.025+.024*(1.-smoothstep(.060,.105,z));
    float cheekTurn=smoothstep(.033,.064,a)*(1.-smoothstep(.092,.139,z));
    float jaw=smoothstep(1.549,1.575,y)*(1.-smoothstep(beardLine-.010,beardLine+.009,y));
    jaw*=smoothstep(.053,.108,z)*smoothstep(.030,.062,a);
    float grainSide=sin(2370.*x+1346.*y+1246.*z+sin(440.*y)*2.8);
    float bristles=sin(3440.*z+1211.*y+921.*x+sin(750.*z+440.*y)*2.1);
    float stubble=clamp(.77+.21*bristles+.44*grain,0.,1.);
    vec3 flank=mix(skin,neutral,.44*cheek);
    flank=mix(flank,uHair,jaw*stubble*(leo?.89:.12));
    vec3 mixed=mix(flank,tone,weight);
    float hairline=1.752-.006*smoothstep(.03,.065,a)+.0022*sin(84.*x);
    float taper=1.-smoothstep(.067,.080,a);
    float sideburn=smoothstep(.047,.065,a)*(1.-smoothstep(.065,.098,z))*smoothstep(1.619,1.684,y);
    float fade=smoothstep(1.663,1.732,y)*(1.-smoothstep(.074,.141,z));
    float hairzone=max(taper*fade,max(sideburn*taper,smoothstep(hairline-.004,hairline+.016,y)));
    float atEar=smoothstep(.069,.08,a)*(1.-smoothstep(1.678,1.701,y));
    mixed=mix(mixed,neutral*(.70+.37*grain),atEar*.70);
    float arc=atan(z-.046,y-1.699);
    float direction=mix(x*1.1+.021*sin(arc*3.1+x*37.)+.004*sin(x*115.+arc*4.9),y-.39*z+.026*cos(z*24.+y*4.),smoothstep(.05,.074,a));
    float sweep=.34*sin(1210.*direction+9.*cos(21.*z))+.22*sin(2810.*direction+4.*sin(18.*y))+.27*cos(420.*direction);
    vec3 cut=uHair*(.98+.38*grain+.105*grainSide+(leo?.68:.16)*sweep);
    mixed=mix(mixed,cut,hairzone*(leo?.83:.97));
    float beardFade=cheekTurn*smoothstep(.060,.089,z)*(1.-smoothstep(1.623,1.648,y))*smoothstep(1.55,1.575,y);
    vec3 beardTone=mix(neutral,uHair,clamp(.695+.39*grain+.07*bristles,0.,1.));
    mixed=mix(mixed,beardTone,beardFade*(leo?.9:.16));
    float root=smoothstep(.049,.067,a)*smoothstep(1.62,1.67,y)*(1.-smoothstep(.081,.096,z));
    mixed=mix(mixed,cut,root*taper*(leo?.55:.18));
    float follicle=sin(2882.*y+1050.*z+8.*sin(z*278.)+2103.*x);
    mixed*=1.+.17*follicle*hairzone;
    float lash=exp(-pow((abs(a-.031)/.016),4.)-pow(abs(y-1.690)/.0016,2.))*front;
    mixed*=1.-.33*lash;
   `).replace('#include <opaque_fragment>',`
     float localHead=smoothstep(1.53,1.59,vNative.y);
     float hand=smoothstep(.422,.481,abs(vNative.x));
     if(hand>0.){
      float tendons=sin(vNative.y*292.+vNative.z*173.+vNative.x*55.);
      float handRim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
      outgoingLight*=mix(vec3(1.),vec3(.93,.88,.86)*(1.+.04*tendons+.079*pigment(vNative*5.)),hand);
      outgoingLight+=hand*handRim*vec3(.036,.012,.007);
     }
     if(localHead>0.){
      float top=smoothstep(1.723,1.768,vNative.y);
      float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
      float ear=smoothstep(.067,.080,abs(vNative.x))*(1.-smoothstep(1.678,1.704,vNative.y));
      vec3 scatter=diffuseColor.rgb*vec3(.18,.15,.136);
      vec3 bounced=outgoingLight*.734+scatter+vec3(.008,.0048,.0032);
      bounced+=rim*(vec3(.033,.014,.007)+ear*vec3(.039,.015,.008));
      bounced=mix(bounced,bounced*.69,top);
      outgoingLight=mix(outgoingLight,bounced,localHead);
     }
     #include <opaque_fragment>`);
  };
  return skin;
 }
 // One corneal surface per eye, with the iris drawn in its local frame.
 function newEyes(a,id){
  const mat=new T.MeshStandardMaterial({roughness:.36,envMapIntensity:.12});
  mat.customProgramCacheKey=()=> 'portrait-iris-3';
  const warm={value:id?new T.Color('#593220'):new T.Color('#694524')};
  mat.onBeforeCompile=s=>{
   s.uniforms.irisBase=warm;
   s.vertexShader='varying vec3 globe;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n globe=position;');
   s.fragmentShader='varying vec3 globe;uniform vec3 irisBase;\n'+s.fragmentShader
    .replace('#include <color_fragment>',`
     #include <color_fragment>
     vec2 eye=globe.xy/.00601;
     float rEye=length(eye);
     float angle=atan(eye.y,eye.x);
     float blades=.11*sin(angle*39.+rEye*5.)+.16*sin(angle*66.-rEye*3.)+.09*cos(angle*15.);
     vec3 iris=irisBase*(.79+blades+.47*exp(-abs(rEye-.58)*7.));
     iris*=1.-.72*smoothstep(.76,1.02,rEye);
     iris=mix(vec3(.003,.002,.001),iris,smoothstep(.42,.49,rEye));
     vec3 ivory=mix(vec3(.386,.331,.289),vec3(.174,.089,.064),smoothstep(1.4,2.42,rEye));
     diffuseColor.rgb=mix(iris,ivory,smoothstep(.965,1.033,rEye));
     diffuseColor.rgb*=.5+.49*(1.-smoothstep(.0,.85,eye.y));
    `).replace('#include <opaque_fragment>',`
     float glint=1.-smoothstep(.035,.133,length(eye-vec2(-.31,.16)));
     glint+=.38*(1.-smoothstep(.03,.09,length(eye-vec2(-.14,.20))));
     outgoingLight=outgoingLight*.78+glint*vec3(1.58,1.44,1.28);
     #include <opaque_fragment>`);
  };
  return ['L','R'].map(side=>{
   const bone=a.bones.get('eye.'+side),old=bone.children[0];
   const mesh=new T.Mesh(new T.SphereGeometry(.01482,36,22),mat);
   mesh.position.set((side==='L'?1:-1)*.00226,-.00151,.00018);
   bone.add(mesh);
   return {old,mesh};
  });
 }
 // Extra expression controls live on the display surface, leaving the
 // skeleton used by hand placement and the collision hull untouched.
 function expressions(g){
  const n=g.attributes.nativePosition;
  const shapes=[0,1,2,3].map(()=>new T.BufferAttribute(new Float32Array(n.count*3),3));
  for(let i=0;i<n.count;i++){
   const x=n.getX(i),y=n.getY(i),z=n.getZ(i),a=Math.abs(x),s=Math.sign(x);
   if(y<1.553||y>1.754||z<.075)continue;
   const f=smooth(.088,.143,z);
   const patch=(u,v,w,h)=>bell(a,u,w)*bell(y,v,h)*f;
   const smile=patch(.026,1.614,.014,.010),laugh=patch(.038,1.652,.024,.016);
   const furrow=patch(.016,1.706,.017,.013),lip=patch(0,1.609,.024,.007);
   
   const eye=patch(.031,1.686,.015,.007),arch=patch(.041,1.704,.022,.010);
   shapes[0].setXYZ(i,-s*.0019*furrow,.0018*arch-.0025*furrow+.0011*laugh,.0016*furrow-.0009*lip);
   shapes[1].setXYZ(i,s*-.0027*smile,-.00235*smile+.0019*laugh+.0006*arch,.0016*laugh-.0013*smile);
   shapes[2].setXYZ(i,-s*.00086*lip,-.00196*lip,.0016*lip);
   shapes[3].setXYZ(i,0,(y>1.685?-.0030:.00193)*eye,.0011*eye);
  }
  g.morphAttributes.position=shapes;g.morphTargetsRelative=true;
 }


 // Tapered ribbons grow directly from triangles on the sculpted scalp.
 // The quiff and the short curls use separate growth directions and lengths.
 function haircut(a,g,id){
  const pos=g.attributes.position,norm=g.attributes.normal,tri=g.index.array;
  const anchor=a.bones.get('head'),origin=V(0,1.648371,.048395);
  const pts=[],tone=[],ix=[],uv=[];
  let seed=918273+id;
  const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const get=(buf,i)=>V().fromBufferAttribute(buf,i);
  function ribbon(start,axis,tan,span,radius,puff,albedo,phase,steps){
   let begin=pts.length/3,across=V().crossVectors(axis,tan).normalize(),arc=rnd()-.5;
   for(let j=0;j<=steps;j++){
    const s=j/steps,lift=Math.sin(Math.PI*(.85*s+.04));
    const bend=(id?.0012:.0019)*Math.sin(phase+s*(id?5.3:4.7));
    const q=start.clone().addScaledVector(tan,s*span)
     .addScaledVector(axis,puff*lift-.00185-s*s*span*span*4.3)
     .addScaledVector(across,bend+s*span*.14*arc);
    const w=radius*(.018+.97*Math.pow(Math.max(.001,Math.sin(Math.PI*(.035+.965*s))),.74));
    for(let k=0;k<2;k++){
     const v=q.clone().addScaledVector(across,(k?1:-1)*w).sub(origin);
     pts.push(...v.toArray());uv.push(k,s);
     const t=albedo*(.48+.65*lift+.06*k);
     tone.push(t,t*.91,t*.82);
    }
    const b=begin+2*j;
    if(j)ix.push(b-2,b-1,b,b,b-1,b+1);
   }
  }
  for(let i=0;i<tri.length;i+=3){
   const ia=tri[i],ib=tri[i+1],ic=tri[i+2];
   if(pos.getY(ia)<1.674)continue;
   const root=get(pos,ia),u=get(pos,ib).sub(root),v=get(pos,ic).sub(root);
   const area=V().crossVectors(u,v).length()*.5;
   const density=id?99500:59800;
   const count=Math.floor(area*density+rnd());
   for(let j=0;j<count;j++){
    const s=Math.sqrt(rnd()),t=rnd(),b=s*t,c=s*(1-t);
    const p=root.clone().addScaledVector(u,b).addScaledVector(v,c);
    const n=get(norm,ia).multiplyScalar(1-s).addScaledVector(get(norm,ib),b).addScaledVector(get(norm,ic),c).normalize();
    const side=smooth(.04,.081,Math.abs(p.x)),front=smooth(.06,.144,p.z);
    const edge=(id?1.701:1.681)+front*(id?.052:.082)+.005*side+.002*Math.cos(88.*p.x)+.007*(rnd()-.5);
    // No growth on the helix, the tragus or the upper pinna.
    const ear=Math.abs(p.x)>.063&&p.z>.008&&p.z<.089&&p.y<1.702;
    if(ear||p.y<edge||n.y<-.3||Math.abs(p.x)>.082)continue;
    const rise=smooth(edge,edge+.031,p.y),wave=rnd()*Math.PI*2;
    const dir=id?V(Math.cos(wave),.27,Math.sin(wave)):V(-.38-.36*Math.sin(p.z*56.+p.x*33.)+.085*rnd(),1.08*(front-.37),-.81);
    dir.addScaledVector(n,-n.dot(dir)).normalize();
    const color=(id?.50:.82)+rnd()**2*(id?.63:1.56);
    const size=(.32+.68*rise)*(.65+.35*front+.23*smooth(1.74,1.806,p.y));
    ribbon(p,n,dir,(id?.004+.004*rnd():.027+.024*rnd())*size,
     (id?.00132:.00128)*(.57+.82*rnd()),(id?.0023+.003*rnd():.004+.006*rnd())*size,color,wave,id?3:7);
   }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(tone,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(ix);geo.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({color:id?0x2c1f1c:0x382016,roughness:.72,envMapIntensity:.22,side:T.DoubleSide,vertexColors:true});
  mat.onBeforeCompile=s=>{
   s.vertexShader='varying vec2 lockUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlockUV=uv;');
   s.fragmentShader='varying vec2 lockUV;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float line=lockUV.x*14.+sin(lockUV.y*5.)*1.6;
    if(abs(lockUV.x-.5)>.40+.1*sin(line*2.7))discard;
    diffuseColor.rgb*=.87+.28*cos(line)+.17*sin(line*2.7);`);
  };
  mat.customProgramCacheKey=()=> 'hair-ribbons-pilot';
  const hair=new T.Mesh(geo,mat);anchor.add(hair);return hair;
 }
 function prepare(a,id){
  const mat=faceMaterial(a.mesh.material);
  const low=sculpt(a.mesh.geometry,id),high=densify(low);
  const variants=[low,high].map(g=>{
   expressions(g);
   const m=new T.SkinnedMesh(g,mat);
   m.frustumCulled=false;m.castShadow=true;m.receiveShadow=true;m.visible=false;
   m.bind(a.skeleton,a.mesh.bindMatrix);a.group.add(m);return m;
  });
  const hair=haircut(a,high,id);
  const eyes=newEyes(a,id);
  return {variants,hair,eyes,active:variants[1],focus:0,voice:0,tension:0,relief:0};
 }
 function select(a,id,ready){
  const on=id<=1&&ready;
  if(on&&!a.study)a.study=prepare(a,id);
  a.studyOn=on;
  if(!a.study)return;
  a.mesh.visible=!on;
  const d=a.study;
  for(const m of a.accessories)if(id===0)m.visible=!on;
  for(const m of d.variants)m.visible=on&&m===d.active;
  d.hair.visible=on&&d.active===d.variants[1];
  for(const {old,mesh} of d.eyes){old.visible=!on;mesh.visible=on}
 }
 function faceMotion(a,tension,relief,blink,focus,voice){
  if(!a.studyOn)return;

  const d=a.study;
  for(const m of d.variants){
   const w=m.morphTargetInfluences;
   w[0]=clamp(tension+focus*.36);w[1]=relief;w[2]=voice;w[3]=blink;
  }
  d.focus=focus;d.voice=voice;d.tension=tension;d.relief=relief;
 }
 const toHands=V(),wrist=V(),desired=new T.Quaternion(),aimAngles=new T.Euler();
 function glance(a,d){
  const therapist=a.role==='therapist';
  const time=performance.now()*.001,glance=Math.tanh(5*Math.sin(time*1.52+.32*Math.sin(time*4.6)));
  let pitch=-.023-.018*d.relief+.016*d.tension,yaw=-.018+.022*d.voice+.029*glance;
  if(therapist&&d.focus>.10){
   toHands.setFromMatrixPosition(a.bones.get('wrist.L').matrixWorld);
   wrist.setFromMatrixPosition(a.bones.get('wrist.R').matrixWorld);
   a.bones.get('head').worldToLocal(toHands.lerp(wrist,.5));
   toHands.y-=.039;toHands.z-=.086;
   pitch=clamp(-toHands.y/.56)*.237+.021;
   yaw=.22*Math.max(-1,Math.min(1,toHands.x/.25));
  }
  yaw+=.005*Math.sin(time*4.1);pitch+=.008*Math.cos(time*2.7);
  for(const {mesh} of d.eyes){
   const s=mesh.position.x>0?1:-1;
   desired.setFromEuler(aimAngles.set(pitch,yaw-s*.014,0));
   mesh.quaternion.copy(mesh.parent.quaternion).invert().multiply(desired);
  }
 }
 const temp=V();
 function sync(a,camera,h){
  if(!a.studyOn)return;
  const d=a.study;
  glance(a,d);
  temp.setFromMatrixPosition(a.bones.get('head').matrixWorld).applyMatrix4(camera.matrixWorldInverse);
  const pixels=.245*h*camera.projectionMatrix.elements[5]/Math.max(.05,-2*temp.z);
  const detailed=pixels>(d.active===d.variants[1]?70:86);
  d.active=d.variants[+detailed];
  d.variants[0].visible=!detailed;d.variants[1].visible=detailed;d.hair.visible=detailed;
  if(a.role==='patient'){
   const src=a.mesh.geometry.attributes.contact.array;
   const attr=d.active.geometry.attributes.contact,f=attr.array;
   f.set(src);
   if(detailed)for(let k=0;k<layout.edges.length;k++){
    const e=layout.edges[k];f[P.count+k]=(src[e[0]]+src[e[1]])*.5;
   }
   attr.needsUpdate=true;
  }
 }
 return {select,faceMotion,sync};
}
