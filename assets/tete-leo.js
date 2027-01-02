// Léo — independent surface in the bind pose, dimensions in millimetres.
// The skeleton provides only the rigid transform. No patient vertices,
// UVs, weights, colliders or targets are used to construct this head.
const chinY=1556,hairlineY=1748;
const heightChange=.05*(hairlineY-chinY);
function ramp(lo,hi,x){
 const u=Math.min(1,Math.max(0,(x-lo)/(hi-lo)));
 return u*u*(3-2*u);
}
// Apply the same offset to the skin, the beard roots and the top of
// the visible neck. Dimensions in millimetres. No changes to the rig.
export function faceLiftMM(y,z){
 const mid=1-ramp(1633,1676,y),jaw=1-ramp(1563,1601,y);
 return heightChange*(.56*mid+.44*jaw)*ramp(9,99,z);
}

export function createLeoHead(T,actor,portrait){
 const root=new T.Group();
 root.name='Léo · tête';
 root.position.set(0,-1.648371,-.048395);
 root.scale.setScalar(.001);
 actor.bones.get('head').add(root);
 const {sin,cos,abs,sqrt,exp,PI,pow,max,min}=Math;
 const V=(...xyz)=>new T.Vector3(...xyz);
 const unit=x=>max(0,min(1,x)),blend=(x,y,k)=>x+(y-x)*k;
 const smooth=ramp;
 const sq=x=>x*x;
 const gauss=(x,m,w)=>exp(-sq((x-m)/w));
 let seed=34178;
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 // Height, half breadth, central plane, side plane, occiput and
 // vertical landmark in the 1254 px frontal colour study.
 const sections=[
  [chinY,.12,137,136,135,1229],[1559,15,151,131,110,1216],
  [1565,29,160,119,84,1197],[1575,43,165,101,43,1152],
  [1586,55,164,84,9,1091],[1598,62,161,70,-7,1030],
  [1614,64.7,160,60,-20,950],[1632,67.1,155.8,53,-33,852],
  [1652,71.5,155.5,50,-45,752],[1666,73,155,48,-51,704],
  [1686,71.9,153,47,-55,632],[1703,72.7,156.4,47,-56,562],
  [1722,73,155.6,48,-54,481],[1746,71,150,48,-46,370],
  [1767,63,137,48,-33,261],[1785,47,114,48,-13,164],
  [1798,24,80,48,18,102],[1803,.14,49,48,47,82]
 ];
 function section(y){
  let i=1;while(i<sections.length-1&&sections[i][0]<y)i++;
  const b=sections[i-1],c=sections[i],a=sections[max(0,i-2)],d=sections[min(i+1,sections.length-1)];
  const span=c[0]-b[0],u=unit((y-b[0])/span);
  const x=k=>blend(b[k],c[k],sq(u)*(3-2*u))+span*u*(1-u)*((1-u)*(c[k]-a[k])/(c[0]-a[0])-u*(d[k]-b[k])/(d[0]-b[0]));
  return [x(1),x(2),x(3),x(4),x(5)];
 }
 // The surface is built in profile. The longitudinal features have
 // their own curves rather than displacing a sphere along its normals.
 function sculpt(x,y){
  const a=abs(x),side=Math.sign(x),p=(u,v,w,h)=>gauss(a,u,w)*gauss(y,v,h);
  let z=4.8*p(43,1661,21,17)+2.5*p(27,1650,15,15)-2.4*p(52,1630,15,19)
        -2.7*p(61,1692,13,16)+2.1*p(46,1602,18,14);
  // Orbital rim, upper crease and the convex area under the cornea.
  const c=y-1685.24-(a-31.1)*.044-side*.11;
  z+=-6.2*p(29,1685,22,12)+3.6*p(32,1700,23,7)+2.*p(15,1699,11,8);
  z+=4.63*gauss(a,31,13.5)*gauss(c,0,7.98);
  z-=.48*gauss(a,32,14)*gauss(c,7.5-.018*sq(a-31),1.59);
  z+=.54*gauss(a,30,15)*gauss(c,-6+.013*sq(a-31),3.7);
  // Dorsum, alae, columella and recessed nostrils.
  z+=8.2*p(0,1680,9.3,25)+16.3*p(0,1659,10.4,21)+13.2*p(0,1648,11.4,9.6);
  z+=10.7*p(12.3,1641,6.1,6.8)+4.4*p(0,1638,4.6,6.5)-3.4*p(9,1638,4.3,2.4);
  z-=1.75*p(18.9,1641,2.2,6.9)+1.4*p(18.5+.43*(1640-y),1629,3.8,12);
  // Muzzle, cupid's bow, wet line and the depression over the chin.
  const seam=1615.35+.59*cos(x*.25)+side*.36+.052*a;
  z+=2*p(4,1629,3.6,6.3)+3.7*p(0,1618,25,17)+4.23*p(6,1620,13,4.35);
  z+=5.88*p(0,1610,17,5.25)-1.44*p(0,seam,22,1.05)-2.4*p(24,1615,4,4);
  z+=2.9*p(0,1583,22,12)-2.5*p(0,1600,17,4)+side*.76*p(37,1667,19,17);
  return z;
 }
 function point(t,y,m=section(y)){
  const [w,f,c,b]=m,h=cos(t),x=w*sin(t);
  let z=h>0?c+(f-c)*pow(h,.74)+smooth(.04,.44,h)*sculpt(x,y):c+(c-b)*h;
  return V(x,y,z);
 }
 // Shape the face in bind space. Skin vertices and beard roots
 // share the same deformation, independently of the contact mesh.
 function contour(p){
  const {x,y,z}=p;
  p.y+=faceLiftMM(y,z);
  const a=abs(x);
  // Soften the bridge and round the tip in the original portrait frame.
  // Keep the eye corners, the base of the nose and the cheeks fixed.
  if(y>1630&&y<1687&&a<20&&z>140){
   const edge=20-5*ramp(1661,1676,y);
   const mask=ramp(1630,1638,y)*(1-ramp(1675,1687,y))*(1-ramp(edge-6,edge,a));
   const bridge=gauss(y,1670,12.5)*gauss(a,0,9.5);
   const tip=gauss(y,1651,8.6)*gauss(a,0,9.7);
   const wing=gauss(y,1642,8)*gauss(a,13,5.9);
   const base=gauss(y,1639,6.8)*gauss(a,0,5.6);
   p.z-=mask*(2.17*bridge+2.68*tip+.42*base+.60*wing);
   p.x+=x*mask*(.091*tip-.072*wing-.048*bridge);
   p.y+=mask*(.97*base-.84*wing+.24*tip);
  }
  // Angle the cheekbone up towards the temple. Spread the volume
  // below it to soften the transition into the existing jaw.
  if(y>1605&&y<1697&&a>21&&z>70){
   const outer=ramp(45,64,a);
   const upper=1-ramp(1658+10*outer,1679+18*outer,y);
   const mask=ramp(21,37,a)*ramp(70,101,z)*ramp(1605,1631,y)*upper;
   const ridge=gauss(y,1661+.32*(a-44),21)*gauss(a,45,24);
   const arch=gauss(y,1660,30)*outer;
   const cheek=gauss(y,1632,23)*gauss(a,44,22);
   p.x+=Math.sign(x)*mask*(2.34*arch+.47*ridge+1.23*cheek);
   p.z+=mask*(3.46*ridge+2.03*cheek);
  }
  // Broaden the chin below the lips with a continuous taper towards
  // the existing jaw angles. Keep the low point at its original height.
  if(y<1602&&a<56&&z>52){
   const chin=ramp(52,98,z)*(1-ramp(37,56,a))*(1-ramp(1578,1599,y));
   const width=.416*Math.exp(-(y-chinY)/15.8);
   p.x+=x*width*chin;
   const front=ramp(120,151,z)*(1-ramp(5,35,a))*(1-ramp(1586,1602,y));
   p.z+=front*(.66*gauss(y,1566,7)-1.18*gauss(y,1580,10)-2.4*gauss(y,1556,4.2));
  }
  if(y<=1560||y>=1641||abs(x)<=25||z<4)return p;
  const lateral=ramp(25,53,abs(x))*ramp(4,44,z)*(1-ramp(122,154,z));
  const body=lateral*ramp(1560,1584,y)*(1-ramp(1581,1641,y));
  // Blend the angle into the lower edge towards the front of the jaw.
  const angle=lateral*gauss(z,81,47)*gauss(y,1587,22);
  p.x+=Math.sign(x)*4.98*body;
  p.y-=2.7*angle;
  p.z-=2.15*angle;
  return p;
 }
 function add(name,xyz,index,mat,uv,colors,shapes){
  const g=new T.BufferGeometry(),attr=(a,n=3)=>new T.Float32BufferAttribute(a,n);
  g.setAttribute('position',attr(xyz));
  if(uv)g.setAttribute('uv',attr(uv,2));
  if(colors)g.setAttribute('color',attr(colors));
  g.setIndex(index);g.computeVertexNormals();
  if(shapes){
   g.morphTargetsRelative=true;
   g.morphAttributes.position=shapes.map(a=>attr(a));
  }
  const mesh=new T.Mesh(g,mat);mesh.name=name;root.add(mesh);return mesh;
 }
 const sight=new T.Vector4(0,0,0,0);
 const skin=new T.MeshStandardMaterial({map:portrait,roughness:.65,envMapIntensity:.22});
 skin.customProgramCacheKey=()=> 'leo-portrait-v8';
 skin.onBeforeCompile=s=>{
  s.uniforms.sight={value:sight};
  s.vertexShader='attribute vec3 portraitMM; varying vec3 restMM;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrestMM=portraitMM;');
  s.fragmentShader=`
 varying vec3 restMM;
 uniform vec4 sight;
 float eyeLight=0.,irisMask=0.,coat=0.,faceMask=0.;
 float bell(float v){return exp(-v*v);}
 float hashP(vec2 a){
  vec3 q=fract(a.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
 }
 `+s.fragmentShader.replace('#include <map_fragment>',`
 float x=restMM.x,y=restMM.y,z=restMM.z,a=abs(x);
 float front=smoothstep(70.,123.,z);
 float pores=hashP(floor(vMapUv*1450.))-.5;
 float wave=sin(x*.51+y*.34)+.5*sin(y*1.14-z*.91);
 float hairline=1636.+62.*smoothstep(-34.,41.,z)+63.*smoothstep(74.,148.,z)-8.*smoothstep(37.,73.,a);
 float cap=smoothstep(-14.,10.,y-hairline+wave*1.8+pores*3.);
 float temple=smoothstep(49.,69.,a)*smoothstep(49.,72.,z)*(1.-smoothstep(78.,104.,z));
 float sideburn=temple*smoothstep(1604.,1643.,y)*(.72+.28*smoothstep(1632.,1696.,y));
 float beardline=1596.+40.*smoothstep(22.,66.,a)+21.*temple-29.*(1.-smoothstep(53.,91.,z));
 float beard=(1.-smoothstep(-5.,5.,y-beardline+wave+6.*pores))*smoothstep(38.,80.,z);
 coat=max(max(cap,sideburn),beard);
 vec3 base=vec3(.497,.207,.142)*(1.+.045*pores);
 base*=1.-.33*bell((z-57.)/23.)*bell((y-1668.)/32.);
 vec3 stubble=vec3(.021,.012,.0078)*(.94+.10*wave+.79*pores);
 base=mix(base,stubble,coat);
 // Right and left palpebral fissures measured in the bind pose.
 // -X is Léo's right. Keep the chart's skin and lashes, but sample
 // above and below the baked iris independently, even during a blink.
 float side=sign(x);
 float rightEye=1.-step(0.,x);
 float halfSpan=mix(13.22,13.08,rightEye);
 float q=(a-31.1)/halfSpan, u=clamp(q,-1.,1.);
 float axis=1685.24+.56*u+.11*side;
 float h=y-axis;
 float corner=pow(max(0.,1.-u*u),.76);
 float blink=smoothstep(.02,.94,sight.z);
 float soft=sight.w;
 float follow=clamp(sight.y,-1.7,2.95);
 float lower=corner*(-3.12-.30*u+.44*soft+1.24*blink-.15*follow+.13*cos(4.5*u));
 float relaxed=corner*(4.64-.82*u-.11*rightEye-.67*soft-.52*follow);
 float upper=mix(relaxed,lower,blink);
 float lidSpan=upper-lower;
 float gate=front*(1.-smoothstep(.97,1.38,abs(q)))*(1.-smoothstep(6.7,12.4,abs(h)));
 float cx=mix(776.5,481.,rightEye);
 float sampleX=cx+side*68.6*q;
 float upperY=615.2+1.4*rightEye+24.7*u*u-2.7*u;
 float lowerY=652.5+1.66*rightEye-9.85*u*u+1.9*sin(4.2*u);
 // Sliding the upper fold over the cornea keeps the lower lid in place.
 float dl=max(0.,lower-h),du=max(0.,h-upper);
 float skinU=upperY-1.6-du*(4.68-1.82*blink*corner);
 float skinL=lowerY+1.55+dl*4.74;
 float fromTop=smoothstep(-.26,.36,h-mix(lower,upper,.5));
 vec2 chart=vMapUv;
 float edgeRow=mix(skinL,skinU,fromTop);
 vec2 lidUv=vec2(sampleX,edgeRow)/1254.;
 vec3 pigment=texture2D(map,chart).rgb;
 // At the outer canthus the fold continues into the skin, even
 // when the moving lid closes. Fade the chart before that junction.
 vec3 lidSkin=texture2D(map,lidUv).rgb;
 vec2 softUV=vec2(chart.x,(677.0-1.42*h)/1254.);
 vec3 clean=texture2D(map,softUV).rgb;
 float canthus=smoothstep(.71,1.02,abs(q));
 float topFold=smoothstep(1.05,2.95,du)*(1.-smoothstep(5.2,8.5,du));
 float soften=clamp(.145+.49*canthus+fromTop*(.195*topFold+.60*blink),.0,.95);
 vec3 tint=mix(clean,vec3(.432,.183,.126),.44);
 tint*=1.-.33*fromTop-.15*bell((q+.83)/.52);
 lidSkin=mix(lidSkin,tint,soften);
 pigment=mix(pigment,lidSkin,gate);

 faceMask=smoothstep(82.,120.+36.*(1.-smoothstep(1564.,1619.,y)),z)*(1.-smoothstep(1722.,1775.,y));
 faceMask*=smoothstep(1559.,1571.,y);
 float lowerArc=1559.+.011*a*a;
 faceMask*=smoothstep(lowerArc,lowerArc+12.,y);
 if(y<1614.)faceMask*=smoothstep(.007,.045,pigment.r-pigment.b);
 
 float value=dot(pigment,vec3(.23,.66,.11));
 vec3 tone=pigment*vec3(.835,.743,.718);
 tone*=.95+.13*smoothstep(0.,.5,value);
 tone+=vec3(.014,.003,.001)*smoothstep(.08,.51,value);
 float orbit=bell((a-30.)/22.)*bell((y-1686.)/11.);
 tone*=1.-.068*orbit;
 tone*=1.-.09*bell((y-1637.)/5.)*bell(a/16.);
 tone*=1.-.23*smoothstep(1724.,1757.,y);
 tone*=1.+pores*.066;
 tone*=1.-.18*bell((y-1696.)/6.)*bell((a-30.)/19.);
 tone*=1.-.12*bell((y-1686.)/10.)*bell((a-17.)/8.);
 tone*=1.-.14*bell((y-1654.)/13.)*bell((a-12.)/5.);
 tone*=1.-.061*bell((y-1648.)/20.)*bell((a-52.)/18.);
 
 diffuseColor.rgb=mix(base,tone,faceMask);
 coat=mix(coat,1.-smoothstep(.009,.108,value),faceMask);
 // Rounded, slightly asymmetric corners and a small wet lower rim.
 float edge=max(h-upper,lower-h);
 float aa=clamp(.53*fwidth(h)+.07*fwidth(a),.18,1.6);
 if(front>.75&&abs(q)<1.32&&abs(h)<12.){
  float edgeFade=1.-smoothstep(.83,1.13,abs(q));
  float lash=bell((h-upper-.27)/.78)*edgeFade;
  float cornerShade=bell((h-.12)/1.13)*bell((q-1.03)/.205);
  diffuseColor.rgb*=1.-.49*cornerShade;
  float fold=bell((h-upper-2.92*corner-1.1-.47*blink)/.92)*edgeFade;
  float margin=bell((h-lower+.41)/.59)*edgeFade;
  float roll=bell((h-lower+.57)/.35)*edgeFade*(1.-blink);
  diffuseColor.rgb*=1.-.14*fold*(1.-blink)-.19*margin;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.014,.004,.002),.71*lash);
  diffuseColor.rgb+=vec3(.057,.022,.015)*roll;
  float canthusShade=bell((h+.26)/.98)*bell((q+.97)/.165);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.142,.032,.018),.51*canthusShade);
  // Both irises follow a single fixation on a curved surface.
  float center=side*(30.87-.065*max(follow,0.))+sight.x;
  vec2 pupil=vec2(x-center,y-1685.75-side*.11+sight.y)/5.92;
  pupil.x*=1.+.0026*sight.x*sight.x;
  float r=length(pupil);
  float angle=atan(pupil.y,pupil.x);
  float ray=.69*sin(angle*41.+r*5.)+.52*cos(angle*26.-r*3.)+.51*sin(angle*84.+r*4.);
  vec3 iris=vec3(.072,.026,.008)*(.84+.147*ray-.42*pupil.y+.27*bell((r-.60)/.17));
  iris*=1.-.78*smoothstep(.76,.994,r);
  iris=mix(vec3(.002,.001,.0008),iris,smoothstep(.425,.525,r));
  vec3 white=mix(vec3(.164,.134,.127),vec3(.146,.073,.060),smoothstep(.38,.96,abs(q)));
  float tear=1.-smoothstep(-.91,-.70,q);
  white=mix(white,vec3(.256,.064,.046),tear);
  float shade=(.21+.80*smoothstep(.03,5.88,upper-h))*(.53+.47*smoothstep(.03,1.6,h-lower));
  shade*=1.-.21*smoothstep(.44,1.,abs(q));
  vec3 eye=mix(iris,white,smoothstep(.91,1.04,r))*shade;
  float cut=(1.-smoothstep(-aa,aa,edge))*smoothstep(.04,.62,lidSpan)*edgeFade;
  diffuseColor.rgb=mix(diffuseColor.rgb,eye,cut);
  irisMask=cut;
  vec2 glass=pupil+vec2(.01*sight.x,-.012*sight.y);
  float sky=bell(length((glass-vec2(-.29,.29))/vec2(.119,.093)));
  float window=bell(length((glass-vec2(-.095,.32))/vec2(.047,.086)));
  float shadow=smoothstep(-.24,1.17,upper-h);
  eyeLight=(.010+.009*bell(q/.43))*roll+cut*shadow*(.29*sky+.087*window+.023*bell(length((glass-vec2(.36,.15))/.077))+.055*tear);
 }

 `).replace('#include <roughnessmap_fragment>',`
 #include <roughnessmap_fragment>
 roughnessFactor=clamp(.608+coat*.25+.058*pores-.109*bell(a/13.)*bell((y-1659.)/24.),.4,.93);
 `).replace('#include <opaque_fragment>',`
 vec3 look=normalize(vViewPosition);
 float border=pow(1.-max(0.,dot(look,normal)),2.35);
 float lightSide=smoothstep(-.3,.73,dot(normal,normalize(vec3(-.84,.39,.2))));
 outgoingLight=mix(outgoingLight,diffuseColor.rgb,.21)+diffuseColor.rgb*vec3(.05,.024,.021);
 outgoingLight+=border*lightSide*vec3(.71,.376,.159)*(1.-.72*coat)*(1.-irisMask)*(.97-.81*orbit);
 outgoingLight=mix(outgoingLight,diffuseColor.rgb,.64*irisMask);
 outgoingLight+=vec3(eyeLight);
 outgoingLight+=diffuseColor.rgb*front*.12*lightSide;
 #include <opaque_fragment>`);
 };
 const xyz=[],portraitMM=[],uv=[],tri=[],shape=[[],[],[],[]];
 const n=162,rows=142;
 for(let j=0;j<=rows;j++){
  const y=chinY+(1803-chinY)*j/rows,m=section(y);
  for(let i=0;i<n;i++){
   // More samples in the central arc than at the back of the skull.
   const t=(i/n-.5)*2*PI;
   const vertex=point(t-.412*sin(t),y,m);
   const {x,z}=vertex,a=abs(x),d=Math.sign(x),front=smooth(88,130,z);
   // Keep the skin shading and the beard line in the original UV frame.
   portraitMM.push(x,y,z);
   contour(vertex);
   xyz.push(vertex.x,vertex.y,vertex.z);
   const p=(u,v,w,h)=>gauss(a,u,w)*gauss(y,v,h)*front;
   const u=4.87*x+d*(4.4*p(12,1640,7,9)+2*p(31,1617,13,14)-.09*max(0,a-48));
   uv.push((630+u)/1254,(m[4]+3.7*p(0,1615,23,11)-9.1*p(30,1704,25,10)-6.8*p(50,1706,12,8)-.66*(y-1700)*p(33,1701,27,9)+(y-1615)*.99*p(0,1614,28,12)+d*.96*p(35,1687,18,13))/1254);
   const brow=p(29,1704,21,9),lip=p(23,1615,12,10),cheek=p(39,1659,21,14);
   const inner=p(15,1703,12,10),mouth=p(0,1615,18,6);
   shape[0].push(-1.45*d*inner,-2.5*inner-.47*brow+.87*cheek,1.17*brow);
   shape[1].push(d*lip*2.7,lip*3.84+cheek*1.84+.4*mouth,cheek*1.38-lip*.93);
   shape[2].push(.52*d*brow,(2.86+d*.78)*brow,.31*brow);
   shape[3].push(.38*d*lip,.24*lip,1.16*mouth);
   if(j){
    const l=(j-1)*n+i,r=(j-1)*n+(i+1)%n;
    tri.push(l,r,l+n,r,r+n,l+n);
   }
  }
 }
 const head=add('Visage · Léo',xyz,tri,skin,uv,null,shape);
 head.geometry.setAttribute('portraitMM',new T.Float32BufferAttribute(portraitMM,3));
 head.castShadow=true;
 // Both levels use the very same surface and expression buffers.
 const reduced=[];
 for(let j=2;j<=rows;j+=2)for(let i=0;i<n;i+=2){
  const u=(j-2)*n+i,v=(j-2)*n+(i+2)%n;
  reduced.push(u,v,u+2*n,v,v+2*n,u+2*n);
 }
 function levels(g,full,small){
  g.setIndex(full.concat(small));g.setDrawRange(0,full.length);
  return fine=>g.setDrawRange(fine?0:full.length,fine?full.length:small.length);
 }
 const faceDetail=levels(head.geometry,tri,reduced);
 
 // Each pinna has a turned-back rim, an inner fork, a tragus and a lobe.
 // Sculpt from the opening out so that the rim rolls behind the ear.
 {
  const pos=[],rgb=[],idx=[];
  for(const s of [-1,1]){
   const rings=31,N=54,base=pos.length/3;
   for(let j=0;j<=rings;j++){
    const r=j/24;
    for(let i=0;i<N;i++){
     const a=2*PI*i/N,u=cos(a)*min(r,1),v=sin(a)*min(r,1);
     const turn=smooth(1,1.3,r);
     const pit=gauss(u,.15,.43)*gauss(v,-.06,.46);
     const ridge=gauss(r,.839,.128)*(1-smooth(.5,1,-v));
     const fork=gauss(u,.44-.49*max(v,0),.16)*gauss(v,.22,.52)+.62*gauss(u,.3+.44*v,.2)*gauss(v,.44,.28);
     const tragus=gauss(u,-.52,.23)*gauss(v,-.083,.23);
     const flesh=gauss(v,-.72,.24);
     const fold=5.1*ridge+2.7*fork+4.8*tragus-2.1*pit+2.8*flesh-9*turn;
     const span=17.1+v*2.7+1.55*sin(v*5.2);
     const x=74.35+.54*u*span+v*2.7+fold*.83+2.1*pit+1.65*flesh-8.6*turn;
     const y=1662+v*30.75-1.6*u*u+1.2*s;
     const z=53.4-.94*span*u-v*8.15+fold*.71+5.1*flesh;
     pos.push(s*x,y,z);
     const f=(.86+.09*ridge+.08*fork-.50*pit-.32*gauss(r,.66,.129)+.18*flesh)*(.96+.09*rand());
     rgb.push(.59*f,.234*f*f,.142*f*f);
     if(j){
      const k=base+(j-1)*N+i,l=base+(j-1)*N+(i+1)%N;
      if(s>0)idx.push(k,k+N,l,l,k+N,l+N);else idx.push(k,l,k+N,l,l+N,k+N);
     }
    }
   }
  }
  add('Oreilles',pos,idx,new T.MeshStandardMaterial({roughness:.71,envMapIntensity:.12,side:T.DoubleSide,vertexColors:true}),null,rgb);
 }

 // A close fade around the ears, a wavy crown and hand-guided
 // forelocks. One draw call for every guide and flyaway together.
 const strandPos=[],strandUV=[],strandCol=[],strandIx=[],shortIx=[];
 function ribbon(points,norms,radius,tint,flare=.12){
  const k=strandPos.length/3,m=points.length-1,spin=rand()*6.28;
  for(let i=0;i<=m;i++){
   const p=points[i],f=i/m;
   const D=points[min(i+1,m)].clone().sub(points[max(i-1,0)]).normalize();
   const S=V().crossVectors(D,norms[i]).normalize();
   S.applyAxisAngle(D,flare*sin(spin+5*f));
   const width=radius*(.37+.63*smooth(0,.27,f))*(1.-.957*smooth(.47,1,f));
   const col=(.58+.42*sin(PI*f))*tint;
   for(const a of [-1,1]){
    strandPos.push(p.x+a*width*S.x,p.y+a*width*S.y,p.z+a*width*S.z);
    strandUV.push((a+1)*.5,f);strandCol.push(col,col*.93,col*.86);
   }
   if(i){
    const j=k+2*i;strandIx.push(j-2,j-1,j,j,j-1,j+1);
    if(radius>.32&&(i%2===0||i===m)){
     const a=j-(i%2?2:4);
     shortIx.push(a,a+1,j,j,a+1,j+1);
    }
   }
  }
 }
 const radial=p=>V(p.x/74,(p.y-1719)/87,(p.z-52)/103).normalize();
 function bunch(knots,radius,number,steps=15){
  const path=new T.CatmullRomCurve3(knots),anchors=[],n=[],b=[];
  for(let i=0;i<=steps;i++){
   const f=i/steps,p=path.getPoint(f),d=path.getTangent(f);
   const v=i?b[i-1].clone():V().crossVectors(d,radial(p));
   v.addScaledVector(d,-v.dot(d)).normalize();
   anchors.push(p);b.push(v);n.push(V().crossVectors(v,d).normalize());
  }
  for(let j=0;j<number;j++){
   const outer=j>=number*.47;
   const seed=2*PI*rand(),r=j===0?0:radius*(.43+.91*rand()),w=.55+rand()*.6;
   const pts=[],normals=[],rolled=rand()*1.1-.55;
   for(let i=0;i<=steps;i++){
    const f=i/steps,phase=seed+rolled*4.4*f+.32*sin(6.7*f+seed);
    const dist=r*(.72+.42*sin(PI*f))*(1+.085*sin(f*16+seed));
    const off=b[i].clone().multiplyScalar(cos(phase)).addScaledVector(n[i],sin(phase));
    const p=anchors[i].clone().addScaledVector(off,dist);
    pts.push(p);normals.push(radial(p).addScaledVector(off,.55).normalize());
   }
   const breadth=outer?.184:w*(j===0?.502:.233);
   ribbon(pts,normals,radius*breadth*(outer?.198:1),.51+rand()**3*(outer?4.7:2.08),.71);
  }
 }
 const edge=t=>1691+(hairlineY-1691)*smooth(.12,.98,cos(t))-51*smooth(.38,.96,-cos(t))+3*sin(6*t);
 function crown(t,f){
  const y=blend(edge(t),1802.99,sin(f*PI*.5));
  const p=point(t,y);
  const a=radial(p),fr=smooth(-.32,1,cos(t)),wave=sin(12*t+f*6)+.61*cos(18*t-f*15);
  const strength=smooth(.03,.45,f);
  const d=blend(-.6,9.3+6*fr+wave*2.8,strength)*(1.-smooth(.74,1,f));
  p.addScaledVector(a,d);
  p.y+=(13.5+2.35*wave*(1.-smooth(.54,1.,f)))*strength;
  return p;
 }
 {
  const pos=[],rgb=[],idx=[],N=128,M=39;
  for(let j=0;j<=M;j++){
   for(let i=0;i<N;i++){
    const t=2*PI*(i/N-.5),f=j/M,p=crown(t,f);
    pos.push(p.x,p.y,p.z);
    const c=.8+.23*rand()+.17*sin(t*24-f*12)+.07*sin(33*t);
    rgb.push(.014*c,.007*c,.004*c);
    if(j){
     const u=(j-1)*N+i,v=(j-1)*N+(i+1)%N;
     idx.push(u,v,u+N,v,v+N,u+N);
    }
   }
  }
  const cap=add('Dégradé',pos,idx,new T.MeshStandardMaterial({roughness:.89,envMapIntensity:.12,vertexColors:true}),null,rgb);
  cap.castShadow=true;
 }
 // Locks sweep over the crown, tangential to the volume below.
 for(let i=0;i<152;i++){
  const t=rand()*PI*2-PI;
  const f=.17+rand()*.82,turn=(.13+rand()*.24)*(cos(t*.81)>0?1:-1),sw=rand()*2*PI;
  const path=[];
  for(let j=0;j<=5;j++){
   const u=j/5,ang=t+turn*(u-.48)+sin(sw+u*5.35)*(.098+.101*f);
   const v=unit(f-u*(.24+.17*f)+.17);
   const p=crown(ang,v);
   p.addScaledVector(radial(p),-2+sin(PI*u)*(2.4+v*6.8));
   path.push(p);
  }
  bunch(path,1.34+3.37*f,8,11);
 }
 for(let i=0;i<370;i++){
  const t=rand()*PI*2-PI,phase=rand()*6.28;
  const f=rand()*.49;
  const P=[],N=[];
  for(let j=0;j<=5;j++){
   const u=j/5,p=crown(t+u*.14*Math.sign(t)+.027*sin(4.7*u+phase),unit(f+.23-u*.29));
   const n=radial(p);p.addScaledVector(n,-1.34+.87*f+sin(PI*u)*4.45);
   P.push(p);N.push(n);
  }
  ribbon(P,N,.34+rand()*.6,.45+1.53*rand()**2);
 }
 // Loose fine hairs depart from the silhouette at the crown.
 for(let k=0;k<110;k++){
  const t=rand()*2*PI,f=.37+.63*rand(),s=.22+.4*rand(),step=.08+.21*rand();
  const el=5+9*rand(),path=[],norm=[];
  for(let i=0;i<=11;i++){
   const u=i/11;
   const p=crown(t+s*u,unit(f-step*u)),n=radial(p);
   p.addScaledVector(n,-3.+sin(PI*u)*el);
   path.push(p);norm.push(n);
  }
  ribbon(path,norm,.11+.095*rand(),.69+rand()**2*5.4);
 }
 const guides=[
  [6.9,[[-25,1778,121],[-50,1786,129],[-69,1771,123],[-70,1755,118],[-59,1745,128],[-42,1754,156]]],
  [5.1,[[-52,1774,106],[-69,1762,119],[-76,1746,117],[-70,1738,113],[-61,1744,118]]],
  [7.6,[[-6,1787,108],[-30,1794,132],[-55,1779,139],[-50,1759,156],[-33,1750,167],[-20,1755,160]]],
  [6.7,[[11,1795,110],[-23,1801,123],[-38,1794,145],[-31,1779,164],[-30,1763,168],[-48,1754,155]]],
  [5.9,[[2,1786,114],[-12,1804,149],[-19,1783,166],[-11,1758,166],[-16,1749,164],[-29,1752,160]]],
  [6.4,[[34,1783,115],[21,1805,135],[-1,1795,159],[-7,1772,172],[4,1754,169],[18,1749,164],[25,1754,162]]],
  [5.3,[[18,1791,124],[4,1801,155],[0,1784,166],[16,1767,168],[24,1752,160],[28,1747,155]]],
  [6.9,[[30,1781,114],[43,1796,126],[25,1788,150],[20,1772,159],[38,1752,159],[57,1745,139]]],
  [6.1,[[43,1779,100],[57,1785,125],[46,1768,144],[51,1752,148],[62,1743,135],[64,1736,121]]],
  [5.3,[[51,1771,98],[70,1767,115],[70,1752,124],[56,1744,139],[48,1751,142]]],
  [4.6,[[48,1762,112],[64,1763,132],[76,1747,110],[75,1727,88]]],
  [1.13,[[-32,1768,153],[-39,1753,163],[-52,1744,155],[-56,1727,140],[-51,1724,139]]],
  [1.86,[[-10,1774,158],[-20,1750,166],[-17,1731,166],[-22,1718,161],[-29,1716,155]]],
  [2.4,[[-3,1760,159],[-8,1747,166],[-5,1732,166],[4,1724,165],[11,1723,160]]],
  [2.3,[[16,1766,153],[22,1749,160],[29,1738,156],[42,1726,146],[49,1728,139]]]
 ];
 for(const [w,arr] of guides)bunch(arr.map(q=>V(...q)),w>3?w:w*.63,w>3?23:9,22);
 // Small broken waves catch the light over the larger clumps.
 for(let k=0;k<51;k++){
  const t=-1.52+k*.058,wave=rand()*6.28,step=.1+rand()*.41;
  const f=.31+.55*rand(),knots=[];
  for(let i=0;i<6;i++){
   const u=i/5,ang=t+step*u+.138*sin(u*5.2+wave);
   const p=crown(ang,unit(f+.1*cos(wave+u*5.1)-u*.135));
   const n=radial(p);
   p.addScaledVector(n,-2+sin(PI*u)*(10+4*cos(wave)));
   knots.push(p);
  }
  bunch(knots,.74+rand()*1.27,5,12);
 }
 // A short second layer breaks the silhouette of the jaw and sideburn.
 for(let i=0;i<1750;i++){
  const s=rand()>.5?1:-1,t=(.07+rand()*1.63)*s,y=1557+rand()*93;
  const p=point(t,y);
  const u=abs(p.x),lim=1596+33*smooth(24,62,u)+19*smooth(1.05,1.52,abs(t));
  if(y>lim+rand()*6-4||p.z<57||u<27&&y>1591)continue;
  const n=V(sin(t),-.56*(1.-smooth(1560,1596,y)),cos(t)).normalize();
  // Move each follicle with its skin point, retaining its original length.
  contour(p);
  const length=.81+rand()*3.59,side=rand()*2-1;
  const path=[],ns=[];
  for(let j=0;j<4;j++){
   const f=j/3;
   const q=p.clone().addScaledVector(n,-.56+sin(f*2.37)*1.05);
   q.x+=(-.31*s+.26*side)*f*length+sin(5*f)*.5;
   q.y-=length*f;q.z+=(.24*side+.13)*length*f;
   ns.push(n);path.push(q);
  }
  ribbon(path,ns,.078+.123*rand(),.68+rand()**4*3.2);
 }
 const hairMat=new T.MeshStandardMaterial({color:0x291e1a,roughness:.76,envMapIntensity:.12,vertexColors:true,side:T.DoubleSide});
 hairMat.customProgramCacheKey=()=> 'wavy-groom-5';
 hairMat.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 fiber;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfiber=uv;');
  s.fragmentShader='varying vec2 fiber;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float line=fiber.x*28.+sin(fiber.y*6.)*1.67;
   float comb=1.+.38*sin(line)+.27*sin(2.62*line)+.13*cos(5.2*line);
   diffuseColor.rgb*=comb;`).replace('#include <opaque_fragment>',`
   vec3 N=normalize(normal);
   float rim=pow(max(0.,dot(N,normalize(vec3(-.72,.59,.22)))),3.);
   float side=smoothstep(-.012,.076,vViewPosition.x);
   float gloss=pow(1.-abs(dot(N,normalize(vViewPosition))),2.);
   float strand=pow(.5+.5*sin(3.*line+2.*cos(fiber.y*7.)),6.);
   float roll=max(0.,dot(N,normalize(vec3(-.25,.84,.42))));
   float shine=pow(roll,6.)*strand;
   outgoingLight=outgoingLight*.68+diffuseColor.rgb*.29+vec3(.143,.086,.055)*shine;
   outgoingLight+=vec3(.046,.029,.021)*pow(roll,4.)*comb;
   outgoingLight+=vec3(.48,.255,.092)*side*(rim*.48+gloss*.46)*comb;
   #include <opaque_fragment>`);
 };
 const locks=add('Boucles et barbe',strandPos,strandIx,hairMat,strandUV,strandCol);


 const fiberDetail=levels(locks.geometry,strandIx,shortIx);
 let fine=true;
 return {root,
  detail(pixels){
   const next=pixels>(fine?127:144);
   if(fine!==next){fine=next;faceDetail(fine);fiberDetail(fine)}
  },
  expression(strain,relief,question,press,blink,softEye){
   const w=head.morphTargetInfluences;
   w[0]=strain;w[1]=relief;w[2]=question;w[3]=press;
   sight.z=unit(blink);sight.w=unit(softEye+.3*strain);
  },
  gaze(yaw,pitch){
   sight.x=12.3*sin(max(-.42,min(.42,yaw)));
   sight.y=11.6*sin(max(-.25,min(.32,pitch)));
  }
 };
}
