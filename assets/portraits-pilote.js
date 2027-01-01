// Léo and the eight patients. The original, invisible mesh remains
// authoritative for every collision, target, contact distance and joint.
export async function portraitStudy(T,base,renderer){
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
 // A separate diffuse texture for the practitioner. Do not edit the common
 // atlas or rebind the patients' uniforms. All measures below are in mm.
 const im=new Image();
 im.src='./assets/leo-albedo.webp';
 await im.decode();
 const leoMap=new T.Texture(im);
 leoMap.flipY=false;leoMap.colorSpace=T.SRGBColorSpace;
 leoMap.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
 leoMap.needsUpdate=true;
 function chart(xs,t){
  for(let i=2;i<xs.length;i+=2){
   if(t<=xs[i])return xs[i-1]+clamp((t-xs[i-2])/(xs[i]-xs[i-2]))*(xs[i+1]-xs[i-1]);
  }
  return xs[xs.length-1];
 }
 const vertical=[1540,1220,1565,1206,1583,1111,1595,1046,1606,993,1616,944,1625,896,1638,814,1648,768,1664,703,1686,632,1704,560,1720,492,1745,365,1765,253,1805,78];
 const horizontal=[0,0,10,49,17,80,31,151,46,223,56,266,63,306,73,338,88,369];
 function likeness(g){
  const dst=g.attributes.position,uv=g.attributes.portrait;
  for(let i=0;i<P.count;i++){
   const x=P.getX(i),y=P.getY(i),z=P.getZ(i),a=Math.abs(x),s=x<0?-1:1;
   let X=dst.getX(i),Y=dst.getY(i),Z=dst.getZ(i);
   const A=a*1000,B=y*1000,F=smooth(.064,.135,z),side=smooth(.042,.087,z);
   const patch=(u,v,w,h)=>bell(A,u,w)*bell(B,v,h);
   // Shoulder fall, sleeve volume, raised neck band, and the placket.
   if(B>1010&&B<1550&&A<366){
    const body=smooth(1010,1080,B)*(1-smooth(1495,1532,B))*(1-smooth(161,220,A));
    const arm=smooth(150,218,A)*(1-smooth(268,291,A))*smooth(1060,1250,B);
    const seam=bell(A,0,12)*smooth(1284,1310,B)*(1-smooth(1476,1494,B));
    const atNeck=smooth(1440,1494,B)*(1-smooth(1510,1526,B));
    const band=atNeck*(1-smooth(65,91,A));
    const front=smooth(.012,.098,z);
    const wave=Math.sin(B*.088+A*.048)+.51*Math.sin(B*.15-A*.016+Math.cos(A*.122));
    const hem=bell(A-.36*(B-1350),273,14)*arm;
    const folds=wave*(.51+.7*smooth(38,120,A))*body;
    X+=s*(2*body+1.1*folds+4.*band+3.*arm)*smooth(0,36,A)*.001;
    Z+=(front*(7.6*body+1.1*folds+2.*seam)+Math.sign(z)*smooth(.0,.05,Math.abs(z))*(6.4*band+arm*9+2*hem))*.001;
    Y+=(arm*(9.6+1.7*wave)+2.5*hem)*Math.sign(y-1.355)*smooth(0,.045,Math.abs(y-1.355))*.001;
    dst.setXYZ(i,X,Y,Z);
   }
   if(y<1.53||a>.113)continue;
   // Soft triangular jaw, projecting tip of the beard, fuller lips and
   // gentler bridge. Preserve all original eye joints and face weights.
   const chin=patch(0,1578,29,25),under=patch(30,1589,23,17);
   const jaw=patch(48,1602,22,32),cheek=patch(41,1654,27,17);
   const tip=patch(0,1647,13,11),wing=patch(13,1641,7,9),lip=patch(0,1614,22,10);
   const brow=patch(30,1704,27,12),orbit=patch(31,1685,16,7.8);
   const lid=orbit*smooth(.137,.151,z),ear=patch(80,1656,10,30)*(1-smooth(.063,.093,z));
   const nostril=patch(9,1637,4.2,3.3),temple=patch(60,1715,19,28);
   let dx=1.48*jaw+1.1*cheek+.51*temple-.75*wing+.89*chin-.68*orbit;
   let dy=-6.66*chin-3.17*under-.49*tip-.23*brow+.64*cheek;
   let dz=1.37*cheek-1.1*patch(37,1624,16,19)+4.2*chin+1.52*under;
   dz+=.15*brow+1.67*patch(0,1668,10,26)+.25*tip-.56*nostril+.1*wing;
   dy+=lid*(B<1685?-1.67:1.19)+s*(.47*brow+.38*cheek-.28*lip);
   dy+=.66*patch(43,1686,7,4.7)+.40*patch(25,1689,8,3.8)-.44*patch(40,1689,7,3.8);
   dz+=.65*lid-.61*patch(20+.31*(1636-B),1628,3.8,14)-.93*patch(31,1695,16,2.1);
   dy+=1.15*patch(6,1621,9,5)-1.44*patch(0,1609,17,5)+.46*patch(28,1616,9,6);
   dz+=1.61*lip+.76*patch(0,1610,15,4)-.66*patch(0,1615,28,2.1)-1.57*patch(0,1600,17,4);
   X+=(s*dx*side*smooth(0,12,A)-s*.64*ear+.34*tip*F)*.001;
   Y+=(dy*F-.61*ear)*.001;Z+=.001*(dz*F+.55*ear);
   dst.setXYZ(i,X,Y,Z);
   const mouth=patch(0,1616,31,16);
   let u=chart(horizontal,A)+mouth*A*.05-5.7*patch(25,1615,15,12);
   let v=chart(vertical,B);
   // Eyeball and cornea are separate geometry. Do not paint the pupil
   // onto the eyelids even when the actor blinks.
   const eyeGate=smooth(12,21,A)*(1-smooth(41,49,A))*bell(B,1685,7.3);
   v+=((B>1685?607:659)-v)*eyeGate;
   u+=3.8*patch(15,1638,10,9);
   u+=10*patch(47,1598,17,20);
   const edge=smooth(.072,.129,z)*(1-smooth(.058,.075,a));
   const weight=edge*smooth(1554,1579,B)*(1-smooth(1739,1766,B));
   uv.setXYZ(i,(629+s*u)/1254,v/1254,weight);
  }
  g.computeVertexNormals();return g;
 }


 // Atlas landmarks in pixels, measured separately for each face.
 // centre, eyes Y, half eye spacing, nose base, lips, chin, brow,
 // hairline, half cheek width, half mouth, nose width.
 const atlasFit=[[214,196,56,260,312,412,172,102,125],
  [632,176,62,249,302,399,147,50,132,56,41],
  [1049,176,59,256,309,396,158,62,128,50,34],
  [220,587,62,669,719,833,565,459,139,56,41],
  [635,588,64,672,724,833,565,464,132,56,37],
  [1053,607,62,693,740,824,575,470,131,55,33],
  [225,1025,65,1100,1156,1245,984,877,133,57,38],
  [634,1007,67,1085,1149,1250,980,840,147,64,39],
  [1053,1017,64,1103,1157,1244,989,882,132,56,36]
 ];
 const irisTint=[0x58301f,0x563222,0x455665,0x57321c,0x80623b,0x724226,0x603319,0x61442d,0x76633d];
 const strandTint=[0x251912,0x291e1a,0x372319,0x33231f,0x57321c,0x291f19,0x261815,0x847668,0x49271d];
 function sculpt(src,id){
  const g=src.clone(),dst=g.attributes.position,uv=g.attributes.portrait;
  const [cx,ey,dx,nose,lip,chin,br,hair,w,mouth,nw]=atlasFit[id];
  const femme=id===5||id===6||id===8,senior=id===7;
  const yChart=[1555,chin,1571,chin-7,1587,chin-.36*(chin-lip),1606,lip+10,1616,lip,1626,lip-10,1638,nose,1651,nose-(nose-ey)*.26,1686,ey,1705,br,1724,(hair+br)*.5,1748,hair+5,1780,hair-7];
  const xChart=[0,0,10,dx*.32,17,dx*.53,31,dx,46,dx*1.485,56,w*.854,66,w*.955,79,w];
  const [mandible,chinDepth,cheeks,bridge,tipWidth,lipDepth,temple]=[
   [],[2,1.3,1.52,-2.5,1.4,1.8,-1.7],[-.65,1.52,.9,1.1,-.55,.23,-.27],
   [2.26,3.8,1.64,.76,1.25,1.1,.42],[.37,2.4,.51,-.85,.56,.67,-.51],
   [-5.65,-1.8,2.58,-2.35,-1.36,1.32,-3.22],[-4.5,-1.1,2.4,-3.68,.74,2.36,-2.9],
   [1.71,3.14,-.25,1.35,.85,.66,.5],[-4.8,-.52,1.12,-.86,-1,.48,-2.78]][id];
  for(let i=0;i<P.count;i++){
   const x=P.getX(i),y=P.getY(i),z=P.getZ(i),a=Math.abs(x),s=x<0?-1:1;
   let X=dst.getX(i),Y=dst.getY(i),Z=dst.getZ(i);
   const A=a*1000,B=y*1000,F=smooth(.064,.135,z),side=smooth(.042,.087,z);
   const patch=(u,v,r,h)=>bell(A,u,r)*bell(B,v,h);
   if(y<1.53||a>.113){
    if(femme&&y>1.45&&a<.106){
     X*=1.-.055*smooth(1.45,1.53,y);
     dst.setXYZ(i,X,Y,Z);
    }
    continue;
   }
   // Separate the new face proportions from the legacy caricature.
   const apply=smooth(1.544,1.58,y)*(1-smooth(1.716,1.759,y))*smooth(.036,.090,z);
   const fullBeard=id===3||id===7;
   X+=(x*(1.+(femme?-.026:fullBeard?.054:.014)*smooth(.0,.053,a))-X)*apply;
   Y+=(y-Y)*apply;
   Z+=(z+.0016*patch(0,1617,32,14)+.0023*patch(31,1685,22,10)-Z)*apply;
   const jaw=patch(47,1598,26,34),point=patch(0,1583,28,21),lips=patch(0,1614,21,10);
   const brow=patch(31,1705,25,11),noseTip=patch(0,1647,13,12),cheek=patch(43,1657,24,17);
   const wing=patch(14,1640,8,7),ear=patch(80,1656,10,30)*(1-smooth(.063,.093,z));
   const lid=patch(31,1685,15,7.8)*smooth(.137,.151,z),orbit=patch(32,1686,19,10);
   const crease=patch(20+.31*(1636-B),1628,3.8,14);
   const upper=patch(6,1621,9,5),bottom=patch(0,1609,17,5);
   let dx1=mandible*.52*jaw+.6*cheeks*cheek+temple*patch(65,1715,18,24)+tipWidth*wing-.75*orbit;
   let dy=-chinDepth*point+.9*cheek+.38*noseTip+(femme?1.3:.43)*brow;
   let dz=chinDepth*point+cheeks*cheek+bridge*patch(0,1661,12,25)+lipDepth*lips;
   dz+=(femme?-.6:.38)*brow+.84*bridge*noseTip-(senior?1.35:.54)*crease;
   dy+=(B<1685?-(femme?1.84:1.92):(femme?1.52:1.34))*lid+s*(.54*brow+.41*cheek-.28*lips);
   dy+=.75*patch(43,1686,7,4.7)+.40*patch(25,1689,8,3.8)-.44*patch(40,1689,7,3.8);
   dy+=upper*.71-bottom*.61+1.23*patch(27,1615,8,6);
   // Bring both margins together at rest without closing the jaw joint.
   dy-=1.52*Math.tanh((B-1615.7)/1.92)*patch(0,1616,29,5.48);
   dy+=.75*patch(20,1616,12,7);
   dx1+=.91*patch(21,1613,9,10);
   dz+=.9*lid-.61*patch(9,1637,4,3.4)-.87*patch(32,1695,16,2.1);
   dz+=.64*bottom-.66*patch(0,1615,26,2.1)-1.04*patch(0,1600,17,4);
   if(femme){
    X-=s*.00215*ear;Y-=(y-1.656)*.075*ear;
    X*=1-.055*smooth(1.62,1.555,y)*(1-smooth(.055,.105,z));
    dx1-=1.05*patch(56,1612,28,38)+1.05*patch(34,1590,17,21);
    dz+=.96*patch(48,1640,18,20)-.69*point;
   }
   if(senior)dy-=1.29*cheek+1.26*patch(26,1615,11,8);
   X+=(s*dx1*side*smooth(0,12,A)-s*.64*ear+.34*noseTip*F)*.001;
   Y+=(dy*F-.61*ear)*.001;Z+=.001*(dz*F+.55*ear);
   dst.setXYZ(i,X,Y,Z);
   let u=chart(xChart,A),v=chart(yChart,B);
   u+=(mouth*A/27.7-u)*bell(B,1616,13)*(1-smooth(24,44,A));
   u+=(nw*A/16.8-u)*bell(B,1641,9)*(1-smooth(15,28,A));
   const eyeGate=smooth(12,21,A)*(1-smooth(41,49,A))*bell(B,1685,7.3);
   v+=((B>1685?ey-(femme?10.3:8.6):ey+10.4)-v)*eyeGate;
   const fade=smooth(.081,.128,z)*(1-smooth(.057,.074,a));
   u*=1.-.185*(1.-smooth(1570,1610,B))*smooth(14,44,A);
   const weight=(1-smooth(.042,.060,a)*(1-smooth(1.617,1.651,y)))*fade*smooth(1558,1580,B)*(1-smooth(1742,1766,B));
   uv.setXYZ(i,(cx+s*u)/1254,v/1254,weight);
  }
  g.computeVertexNormals();return g;
 }

 // De-light the pigment samples before applying the existing room light.
 // The face atlas is already local. Only sample its neighbourhood in close-ups.
 function faceMaterial(mat,signals,therapist){
  const skin=mat.clone();
  skin.customProgramCacheKey=()=>therapist?'leo-navy-portrait-v3':'portrait-life-8';
  skin.onBeforeCompile=(s,r)=>{
   mat.onBeforeCompile(s,r);
   s.fragmentShader=s.fragmentShader.replace('.058*strand*smoothstep(1.716,1.77,y)', '(uPerson==7.?0.:.058)*strand*smoothstep(1.716,1.77,y)');
   if(therapist){
    s.uniforms.uPortraits={value:leoMap};
    s.uniforms.uHair={value:new T.Color('#211613')};
    s.fragmentShader=s.fragmentShader.replace('if(y<.105)',`
     // Short-sleeve navy tunic with a Mandarin collar open at the throat.
     if(uPerson<.5 && y>1.004){
      float collarTop=1.512+.024*smoothstep(.018,.089,a)+.013*(1.-front);
      float notch=0.;
      float neckEdge=collarTop-y-notch;
      float cuff=.276+.36*(y-1.35)-a;
      cuff=max(cuff,.173-a);
      if(neckEdge>0. && cuff>0.){
       cloth=1.;
       float yarn=.5+.5*sin(2100.*y+2810.*x);
       float roll=.05*sin(183.*y+39.*x+sin(54.*x)*2.);
       float turn=smoothstep(.176,.223,a);
       float stripe=mix(1.,.79,.5*turn+.22*band(cuff-.028,.009));
       vec3 twill=vec3(.014,.032,.109)*(.97+grain*.14+.06*yarn+roll)*stripe;
       float collar=0.;
       twill*=1.-.30*band(collarTop-y-.005,.0023)+.13*collar;
       twill*=1.-.40*band(neckEdge-.0018,.0018)-.25*band(cuff-.019,.0017);
       twill*=1.+.21*yarn*(band(cuff-.016,.001)+band(neckEdge-.007,.0012));
       float seam=abs(x+.0015);
       if(front>.46){
        float placket=band(seam,.015)*smoothstep(1.307,1.312,y)*(1.-collar);
        twill*=1.+.139*placket-.33*band(seam-.014,.0014)*placket;
        float chest=1.343+.054*a;
        twill*=1.-.26*band(y-chest,.0017)+.21*band(y-chest+.002,.0012);
        // Welt of the single chest pocket.
        if(x>.052&&x<.138){
         float pocket=chest-.002;
         float sides=band(abs(x-.095)-.041,.0015);
         float open=band(y-pocket,.004);
         twill*=1.-.69*open+.23*band(y-pocket+.005,.002);
         if(y<pocket&&y>pocket-.097)twill*=.929-.24*sides+.034*yarn;
        }
        float snap=min(length(vec2(x,y-1.463)),length(vec2(x,y-1.389)));
        if(snap<.0055){
         float rim=band(snap-.00371,.00117);
         twill=mix(twill*.38,vec3(.41,.44,.49),rim*(.81-.18*sin(720.*x)));
        }
       }
       return twill*vFabric;
      }
     }
     if(y<.105)`);
   }

   s.uniforms.uPlay={value:signals};
   s.fragmentShader=`uniform vec4 uPlay;
    vec2 skinSlope=vec2(0.);
    float skinGloss=0.;
    const vec3 luma=vec3(.2126,.7152,.0722);
    float spot2(vec2 delta,vec2 size){vec2 p=delta/size;return exp(-dot(p,p));}
    float hash21(vec2 p){
     vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
     q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
    }
    float hairNoise(vec2 p){
     vec2 cell=floor(p),f=fract(p);
     f=f*f*(3.-2.*f);
     return mix(mix(hash21(cell),hash21(cell+vec2(1.,0.)),f.x),
       mix(hash21(cell+vec2(0.,1.)),hash21(cell+vec2(1.)),f.x),f.y);
    }
    `+s.fragmentShader;
   s.fragmentShader=s.fragmentShader.replace('vec3 mixed=mix(skin,pigmentColor*1.06,weight);',`
    bool leo=uPerson<.5;
    float lum=dot(pigmentColor,luma);
    vec3 neutral=leo?vec3(.494,.256,.184):vec3(.291,.126,.079);
    if(uPerson==2.)neutral=vec3(.545,.30,.214);
    if(uPerson==3.)neutral=vec3(.421,.206,.137);
    if(uPerson==4.)neutral=vec3(.582,.286,.179);
    if(uPerson==5.)neutral=vec3(.478,.230,.149);
    if(uPerson==6.)neutral=vec3(.248,.104,.065);
    if(uPerson==7.)neutral=vec3(.443,.213,.13);
    if(uPerson==8.)neutral=vec3(.538,.279,.184);
    float cheek=smoothstep(.072,.129,z)*(1.-smoothstep(1.722,1.758,y));
    float orbit=spot2(vec2(a-.031,y-1.686),vec2(.023,.011));
    float brow=spot2(vec2(a-.033,y-1.702),vec2(.026,.006));
    float lip=spot2(vec2(a,y-1.616),vec2(.024,.009));
    float forehead=spot2(vec2(a,y-1.727),vec2(.049,.016));
    float nose=spot2(vec2(a,y-1.656),vec2(.015,.031));
    float warm=spot2(vec2(a-.044,y-1.655),vec2(.020,.017));
    vec3 tone=pow(max(.002*vec3(1.),pigmentColor),vec3(.92))*(leo?.745:.766);
    tone=mix(tone,neutral,.115*smoothstep(.09,.38,lum));
    tone+=neutral*(.115*orbit+.038*brow);
    tone*=vec3(1.+.037*warm,.995+.038*warm,1.01+.022*warm);
    tone+=lip*vec3(.011,.005,.006);
    tone*=1.-(leo?.075:.154)*spot2(vec2(a,y-1.6215),vec2(.024,.004));
    vec2 tx=vec2(1./1254.,0.);
    float left=dot(texture2D(uPortraits,vPortrait.xy-tx.xy).rgb,luma);
    float right=dot(texture2D(uPortraits,vPortrait.xy+tx.xy).rgb,luma);
    float upper=dot(texture2D(uPortraits,vPortrait.xy-tx.yx).rgb,luma);
    float lower=dot(texture2D(uPortraits,vPortrait.xy+tx.yx).rgb,luma);
    float fine=clamp(lum-.25*(left+right+upper+lower),-.08,.08);
    skinSlope=clamp(vec2(left-right,upper-lower)*.58,-.12,.12)*weight;
    skinGloss=weight*clamp(.092*nose+.048*forehead+.08*lip+.032*warm-.22*fine,0.,.16);
    tone*=1.+fine*1.78;
    float lines=sin((y-1.720)*1440.-cos(a*68.)*.84+.2*sin(462.*x));
    float wrinkle=forehead*max(0.,lines-.67);
    tone*=1.-(.10+.43*uPlay.x)*wrinkle;
    float fold=abs(a-.021-.46*(1.634-y));
    float foldZone=spot2(vec2(fold,y-1.626),vec2(.0018,.016));
    tone*=1.-foldZone*(.047+.15*uPlay.y);
    // Diffuse shadow of the upper lid, lower waterline, and a subtle crease
    // under the outer canthus. No static pupils or highlights in the skin.
    float eyeSpan=1.-smoothstep(.011,.018,abs(a-.031));
    float arc=1.6902-16.*(a-.030)*(a-.030);
    float lash=(1.-smoothstep(.00043,.0016,abs(y-arc)))*eyeSpan;
    float crease=spot2(vec2(a-.031,y-arc-.0041),vec2(.016,.00085));
    float water=spot2(vec2(a-.032,y-1.6815),vec2(.012,.00091));
    float eyeTail=spot2(vec2(a-.047,y-1.686),vec2(.007,.005));
    float crow=sin((y-1.685)*1960.+.6*cos(a*390.));
    tone*=1.-.31*lash-.14*crease-.25*eyeTail*max(0.,crow)*max(uPlay.y,uPlay.w);
    tone+=water*vec3(.017,.009,.006)*(1.-uPlay.w);
    vec3 flank=mix(skin,neutral,.46*cheek);
    float sideFace=smoothstep(.047,.063,a)*smoothstep(.064,.094,z);
    flank=mix(flank,neutral*(.96+.184*grain),sideFace*.78);
    float softTemple=smoothstep(.045,.062,a)*smoothstep(1.608,1.650,y)*(1.-smoothstep(.108,.144,z));
    flank*=1.+.14*softTemple*(hairNoise(vec2(z+.5*a,y)*470.)-.5);
    vec3 mixed=mix(flank,tone,weight*(1.-softTemple*.96));
    if(uPerson==7.)mixed=mix(mixed,neutral*(1.+.07*grain),smoothstep(1.73,1.756,y)*smoothstep(.015,.102,z)*(1.-smoothstep(.042,.065,a)));
    float hairline=(uPerson==7.?1.798:1.753)-.006*smoothstep(.029,.063,a)+.003*cos(x*87.+.62);
    float taper=1.-smoothstep(.067,.080,a);

    float fade=smoothstep(1.667,1.733,y)*(1.-smoothstep(.074,.141,z));
    float backHair=taper*fade*(1.-smoothstep(.054,.103,z));
    float temple=smoothstep(.052,.062,a)*smoothstep(.041,.062,z)*(1.-smoothstep(.086,.115,z));
    float lowerFade=smoothstep(1.646,1.694,y)*temple*taper;
    float contour=smoothstep(1.734,1.753,y+.004*cos(x*172.)+.002*grain);
    float sides=smoothstep(.052,.069,a)*smoothstep(1.68,1.73,y)*(1.-smoothstep(.105,.132,z));
    if(leo)lowerFade=max(lowerFade,max(.95*sides,contour*.77));
    float hairzone=max(backHair,max(lowerFade,smoothstep(hairline-.008,hairline+.019,y)));
    if(uPerson==7.)hairzone*=1.-smoothstep(.065,.13,z)*(1.-smoothstep(.036,.065,a));
    float atEar=smoothstep(.066,.080,a)*(1.-smoothstep(1.678,1.701,y));
    mixed=mix(mixed,neutral*(.88+.20*grain)*vec3(1.06,.94,.86),atEar*.72);
    float turn=smoothstep(.048,.076,a);
    vec2 area=vec2(atan(x,z-.045)*.082,y);
    vec2 hairUV=vec2(area.x+sign(x)*(.31*(y-1.6)+.00121*sin(107.*y)),area.y);
    float fibers=hairNoise(hairUV*vec2(1060.,357.));
    float plumes=hairNoise(area*120.);
    float cutAngle=atan(z-.046,y-1.699);
    float way=mix(x+.012*sin(4.5*cutAngle+x*33.)+.004*sin(x*92.+cutAngle*4.9),y-.27*z+.017*cos(z*24.+y*4.),turn);
    float sweep=.34*sin(1210.*way+8.*cos(21.*z))+.22*sin(2810.*way+4.*sin(18.*y))+.27*cos(420.*way);
    vec3 cut=uHair*(.72+.66*fibers+.23*grain+(leo?.36:.16)*sweep);
    mixed=mix(mixed,cut,hairzone*(leo?.79:.94));
    // A continuous beard grows under the jaw and into the sideburns.
    float sideRegion=smoothstep(.027,.064,a);
    float lineY=1.617+.023*sideRegion+.031*(1.-smoothstep(.067,.107,z))+.008*(plumes-.5);
    float jaw=smoothstep(1.549,1.575,y)*(1.-smoothstep(lineY-.009,lineY+.010,y));
    jaw*=smoothstep(.050,.081,z)*smoothstep(.019,.046,a);
    float chin=spot2(vec2(a,y-1.578),vec2(.041,.025))*smoothstep(.053,.108,z);
    float roots=smoothstep(1.614,1.646,y)*temple*taper;
    float cover=clamp(max(max(jaw,chin),roots),0.,1.);
    float whisker=clamp((leo?.959:.818)+(leo?.396:.53)*(fibers-.5)+.19*grain+.14*(plumes-.5),0.,1.);
    vec3 whiskerTone=mix(neutral,uHair,whisker);
    if(leo){
     cover=max(cover,smoothstep(.073,.117,z)*smoothstep(.026,.05,a)*(1.-smoothstep(1.612,1.636,y)));
     float margin=1.555+.054*(1.-smoothstep(.053,.133,z));
     cover*=smoothstep(margin-.012,margin+.008,y);
     float lowerChin=1.-smoothstep(1.590,1.611,y);
     cover*=mix(lowerChin,1.,smoothstep(.026,.046,a));
     mixed=mix(mixed,neutral*(.96+.12*grain),smoothstep(.050,.069,a)*(1.-smoothstep(.068,.090,z))*smoothstep(1.55,1.59,y)*(1.-smoothstep(1.59,1.62,y))*.73);
    }
    float thickness=leo?(.99-.665*weight):(.14-.09*weight);
    if(uPerson==2.||uPerson==5.||uPerson==6.||uPerson==8.){cover=0.;thickness=0.;}
    if(uPerson==3.||uPerson==7.||uPerson==4.){
     float margin=1.555+.054*(1.-smoothstep(.053,.133,z));
     cover*=smoothstep(margin-.012,margin+.008,y);
     float density=uPerson==4.?.61:.945;
     thickness=density*(1.-.86*weight);
     whiskerTone=mix(neutral,uHair,clamp(.895+.51*(fibers-.5)+.19*grain+.16*(plumes-.5),0.,1.));
    }
    mixed=mix(mixed,whiskerTone,cover*thickness);
    mixed*=1.+(fibers-.5)*(.17*hairzone+.3*cover);
    mixed*=1.-(leo?.115:.08)*chin;
   `).replace('roughnessFactor=clamp(fibre.b+.028*variance-.12*tZone+.026*creases,.39,.96);',`
    roughnessFactor=clamp(fibre.b+.028*variance-.065*tZone+.026*creases-skinGloss,.365,.96);`)
    .replace('normal=emboss(normal,skinZone?.29:.64);',`
     micro.xy+=skinSlope;normal=emboss(normal,skinZone?.46:.64);`)
    .replace('#include <opaque_fragment>',`
     float sunRim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.)*smoothstep(.02,.95,dot(normal,normalize(vec3(-.84,.58,-.12))));
     outgoingLight+=sunRim*vec3(.31,.17,.086);
     if(cloth>.5&&cloth<1.5){
      float heather=.55*sin(vNative.y*923.+vNative.x*395.+cos(vNative.z*183.))+.4*pigment(vNative*4.);
      float sheen=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
      outgoingLight*=vec3(.924,.956,.972)*(.985+.026*heather);
      outgoingLight+=sheen*(.045+.018*heather)*vec3(1.,.92,.84);
     }
     float localHead=smoothstep(1.53,1.59,vNative.y);
     float hand=smoothstep(.422,.481,abs(vNative.x));
     if(hand>0.){
      float tendons=sin(vNative.y*292.+vNative.z*173.+vNative.x*55.);
      float handRim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
      outgoingLight*=mix(vec3(1.),vec3(.90,.86,.84)*(1.+.04*tendons+.079*pigment(vNative*5.)),hand);
      outgoingLight+=hand*handRim*vec3(.036,.012,.007);
     }
     if(localHead>0.){
      float top=(uPerson==7.?0.:1.)*smoothstep(1.723,1.768,vNative.y);
      float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
      float ear=smoothstep(.067,.080,abs(vNative.x))*(1.-smoothstep(1.678,1.704,vNative.y));
      vec3 scatter=diffuseColor.rgb*vec3(.246,.219,.194);
      vec3 bounced=outgoingLight*.644+scatter+vec3(.006,.0044,.0032);
      bounced+=rim*(vec3(.032,.015,.008)+ear*vec3(.046,.017,.007));
      bounced=mix(bounced,bounced*.68,top);
      outgoingLight=mix(outgoingLight,bounced,localHead);
     }
     #include <opaque_fragment>`);
  };
  return skin;
 }
 // Iris parallax follows the pupil. The corneal glint is view dependent
 // and remains on the convex surface during an eye movement.
 function newEyes(a,id){
  const mat=new T.MeshStandardMaterial({roughness:.27,envMapIntensity:.063});
  mat.customProgramCacheKey=()=> 'portrait-iris-8';
  const warm={value:new T.Color(irisTint[id])};mat.userData.iris=warm;
  mat.onBeforeCompile=s=>{
   s.uniforms.irisBase=warm;
   s.vertexShader='varying vec3 globe;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n globe=position;');
   s.fragmentShader='varying vec3 globe;uniform vec3 irisBase;\n'+s.fragmentShader
    .replace('#include <color_fragment>',`
     #include <color_fragment>
     vec2 eye=globe.xy/.00648;
     float rEye=length(eye);
     float angle=atan(eye.y,eye.x);
     float blades=.12*sin(angle*41.+rEye*6.)+.14*sin(angle*57.-rEye*4.)+.086*cos(angle*15.);
     vec3 iris=irisBase*(.81+.24*max(0.,-eye.y)+blades+.36*exp(-abs(rEye-.58)*7.));
     iris*=1.-.77*smoothstep(.71,.97,rEye);
     iris=mix(vec3(.002,.0016,.0014),iris,smoothstep(.434,.514,rEye));
     vec3 ivory=mix(vec3(.313,.266,.235),vec3(.132,.065,.044),smoothstep(.88,2.52,rEye));
     vec3 eyeColor=mix(iris,ivory,smoothstep(.93,1.08,rEye));
     float lidShade=1.-.59*smoothstep(-.4,.77,eye.y+.16*abs(eye.x));
     diffuseColor.rgb=eyeColor*lidShade;
    `).replace('#include <opaque_fragment>',`
     vec3 viewDir=normalize(vViewPosition);
     vec3 H=normalize(normalize(vec3(-.47,.39,1.93))+viewDir);
     vec3 R=reflect(-viewDir,normal);
     float window=pow(max(0.,dot(H,normal)),715.);
     float sky=pow(max(0.,dot(R,normalize(vec3(.54,.18,1.)))),251.);
     outgoingLight=mix(outgoingLight*.70,diffuseColor.rgb,.45)
       +window*vec3(1.39,1.36,1.24)+sky*vec3(.28,.32,.38);
     #include <opaque_fragment>`);
  };
  return ['L','R'].map(side=>{
   const bone=a.bones.get('eye.'+side),old=bone.children[0];
   const mesh=new T.Mesh(new T.SphereGeometry(.01483,36,22),mat);
   mesh.position.set((side==='L'?1:-1)*.00194,-.00173,.00021);
   bone.add(mesh);
   return {old,mesh};
  });
 }
 // All expression shapes are relative offsets, in metres; the simulation
 // continues to use its original mesh. The fifth shape closes only one lid
 // at a time to allow for a slight, physiological lag.
 function expressions(g){
  const n=g.attributes.nativePosition;
  const shapes=Array.from({length:8},()=>new T.BufferAttribute(new Float32Array(n.count*3),3));
  for(let i=0;i<n.count;i++){
   const x=n.getX(i),y=n.getY(i),z=n.getZ(i),a=Math.abs(x),s=Math.sign(x);
   if(y<1.553||y>1.752||z<.075)continue;
   const f=smooth(.088,.143,z);
   const patch=(u,v,w,h)=>bell(a,u,w)*bell(y,v,h)*f;
   const corner=patch(.026,1.615,.014,.010),laugh=patch(.038,1.652,.024,.016);
   const center=patch(.015,1.704,.018,.012),lip=patch(0,1.609,.024,.007);
   const eye=patch(.031,1.686,.015,.007),arch=patch(.041,1.704,.022,.010);
   const lower=patch(.031,1.680,.016,.005),upper=patch(.031,1.690,.017,.007);
   const under=patch(.032,1.673,.014,.009),forehead=patch(.023,1.717,.024,.014);
   const cheek=patch(.029,1.634,.014,.019),nostril=patch(.014,1.639,.006,.008);
   const topLip=patch(0,1.621,.024,.007),jaw=patch(0,1.590,.033,.022);
   const frown=patch(.018,1.623,.014,.014);
   shapes[0].setXYZ(i,-s*.00215*center+s*.00088*nostril,.00145*arch-.0034*center+.00089*laugh+.00055*lower,.00134*center-.00072*lip+.00044*nostril);
   shapes[1].setXYZ(i,-s*.0021*corner+s*.00073*cheek,(-.0008+s*.00062)*corner+.0031*laugh+.0012*under+.0011*arch,.0022*laugh-.0018*corner+.00085*cheek);
   shapes[2].setXYZ(i,-s*.00124*lip,.0005*topLip-.0025*lip-.00155*jaw,.0012*lip+.00053*topLip);
   shapes[3].setXYZ(i,0,(y>1.685?-.00257:.00142)*eye,.00105*eye);
   shapes[4].setXYZ(i,0,-.0069*upper+.0028*lower,.0019*eye);
   shapes[5].setXYZ(i,0,.00256*arch+.0013*forehead+.001*center+.00044*upper,.00054*forehead);
   shapes[6].setXYZ(i,-s*.0014*corner,-.00094*topLip+.00118*lip-.00046*corner,.00136*topLip+.0014*lip);
   shapes[7].setXYZ(i,s*.00055*nostril,.00057*cheek+.00059*frown+.00068*lower-.00051*upper,.00058*cheek+.00038*nostril);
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
    const bend=(id?.0012:.00114)*Math.sin(phase+s*(id?5.3:4.7));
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
   const short=id===1||id===3||id===6;
   const density=short?90000:52000;
   const count=Math.floor(area*density+rnd());
   for(let j=0;j<count;j++){
    const s=Math.sqrt(rnd()),t=rnd(),b=s*t,c=s*(1-t);
    const p=root.clone().addScaledVector(u,b).addScaledVector(v,c);
    const n=get(norm,ia).multiplyScalar(1-s).addScaledVector(get(norm,ib),b).addScaledVector(get(norm,ic),c).normalize();
    const side=smooth(.04,.081,Math.abs(p.x)),front=smooth(.06,.144,p.z);
    const edge=(id?1.694:1.682)+front*(id?(id===2||id===4||id===5||id===8?.064:.052):.081)+(id?.005:.012)*side+.002*Math.cos(88.*p.x)+.007*(rnd()-.5);
    // No growth on the helix, the tragus or the upper pinna.
    const ear=Math.abs(p.x)>.063&&p.z>.008&&p.z<.089&&p.y<1.702;
    if(ear||p.y<edge||n.y<-.3||Math.abs(p.x)>.082)continue;
    const rise=smooth(edge,edge+.031,p.y),wave=rnd()*Math.PI*2;
    if(id===7&&p.z>.04&&Math.abs(p.x)<.055&&p.y>1.712)continue;
    const dir=short?V(Math.cos(wave),.27,Math.sin(wave)):id?V((id===2||id===8?.53:-.27)-.2*Math.sin(p.z*49.+p.x*31.),front-.37,-.81):V(-.38-.36*Math.sin(p.z*56.+p.x*33.)+.085*rnd(),1.08*(front-.37),-.81);
    dir.addScaledVector(n,-n.dot(dir)).normalize();
    const color=(short?.50:.82)+rnd()**2*(short?.63:1.56);
    const size=(.32+.68*rise)*(.65+.35*front+.23*smooth(1.74,1.806,p.y));
    ribbon(p,n,dir,(short?.004+.004*rnd():.027+.024*rnd())*size,
     (short?.00148:.00133)*(.57+.82*rnd()),(short?.0026+.0021*rnd():.0036+.0036*rnd())*size,color,wave,short?3:7);
   }
  }
  // Bind the curls to the head joint in the same local frame as the scalp.
  // A group of tapered ribbons follows each curl with a small phase offset.
  {
   const Vmm=(x,y,z)=>V(x/1000,y/1000,z/1000);
   function lock(knots,strands,width,spread,steps=13){
    const path=new T.CatmullRomCurve3(knots);
    const p=[],u=[],v=[];
    const seed=V(1,.17,0).normalize();
    for(let i=0;i<=steps;i++){
     const w=i/steps;
     p.push(path.getPoint(w));const tangent=path.getTangent(w);
     const d=i?u[i-1].clone():seed.clone();
     d.addScaledVector(tangent,-d.dot(tangent)).normalize();
     u.push(d);v.push(V().crossVectors(tangent,d).normalize());
    }
    const phase=rnd()*Math.PI*2;
    for(let strand=0;strand<strands;strand++){
     const offset=pts.length/3,phi=rnd()*6.283;
     const radius=spread*Math.sqrt(rnd()),hue=.68+.45*rnd()+1.29*rnd()**4;
     const w=width*(.43+.56*rnd());
     const twist=1.6*(rnd()-.5);
     for(let j=0;j<=steps;j++){
      const s=j/steps,lift=Math.sin(Math.PI*s);
      const a=phi+twist*s+.2*Math.sin(s*5+phase),r=radius*(.29+.74*lift+.37*s);
      const mid=p[j].clone().sub(origin).addScaledVector(u[j],r*Math.cos(a)).addScaledVector(v[j],r*Math.sin(a));
      const d=u[j].clone().multiplyScalar(Math.cos(a+1.18)).addScaledVector(v[j],Math.sin(a+1.18));
      const thick=w*(.04+Math.pow(Math.max(.0,Math.sin(Math.PI*s)),.64));
      for(let k=0;k<2;k++){
       pts.push(...mid.clone().addScaledVector(d,k?thick:-thick).toArray());uv.push(k,s);
       const f=hue*(.72+.65*lift+.06*k);
       tone.push(f,f*.92,f*.87);
      }
      const b=offset+j*2;
      if(j)ix.push(b-2,b-1,b,b,b-1,b+1);
     }
    }
   }
   if(!id){
   for(let i=0;i<tri.length;i+=3){
    const k=tri[i],p=get(pos,k);
    if(p.y<1.726||Math.abs(p.x)>.077||p.z<.002)continue;
    const lower=1.716+.027*smooth(.068,.150,p.z);
    if(p.y<lower)continue;
    const area=V().crossVectors(get(pos,tri[i+1]).sub(p),get(pos,tri[i+2]).sub(p)).length()*.5;
    if(area*6900<rnd())continue;
    const n=get(norm,k).normalize();
    const axis=V(.65-rnd()*1.3,1.1*(smooth(.046,.155,p.z)-.39),-.68);
    axis.addScaledVector(n,-axis.dot(n)).normalize();
    const lateral=V().crossVectors(n,axis).normalize();
    const r=(.004+.0075*rnd())*(.37+.63*smooth(lower,1.777,p.y))*(1.-.54*smooth(.048,.075,Math.abs(p.x))),spin=rnd()<.48?1:-1;
    const points=[p.clone().addScaledVector(n,-.002)];
    for(let j=1;j<=6;j++){
     const s=j/6,theta=5.47*s;
     points.push(p.clone().addScaledVector(axis,r*(s*1.72-.88*Math.sin(theta)))
      .addScaledVector(n,r*(.5+1.78*Math.sin(s*2.88)-s*s*.5))
      .addScaledVector(lateral,spin*r*(.1+.94*Math.sin(theta+.18))));
    }
    lock(points,6,.00131,.0036,12);
   }
   // The front curls turn down in front of the forehead with a few
   // finer, irregular tips separated from the dense crown.
   for(let j=0;j<20;j++){
    const x=(j-9.5)*6.66;
    const side=x/68;
    const z=154-30*side*side,fall=1748+6*Math.cos(.72*j)+3*rnd()-6*side*side;
    const lift=1792+10*rnd()-27*side**2;
    const curl=(.25+.84*rnd())*(rnd()<.5?1:-1);
    lock([Vmm(x*.82,lift-14,z-39),Vmm(x-6*curl,lift+5,z-26),
     Vmm(x-11*curl,lift-5,z-6),Vmm(x+8*curl,fall+22,z+6),
     Vmm(x+4*curl,fall+8,z+12),Vmm(x-6*curl,fall+1,z+9),
     Vmm(x-12*curl,fall+5,z+4)],11,.00126,.0051,17);
   }
   const wisps=[
    [[-16,1764,144],[-18,1758,160],[-12,1740,168],[-12,1724,165],[-23,1718,162]],
    [[-4,1767,146],[-11,1751,164],[-8,1734,167],[4,1722,164],[9,1723,162]],
    [[41,1764,129],[43,1755,148],[38,1745,154],[47,1730,153],[52,1733,147]],
    [[-44,1764,125],[-47,1756,145],[-42,1737,154],[-49,1729,150]],
    [[9,1772,143],[18,1755,163],[16,1741,171],[23,1733,165],[31,1737,159]]
   ];
   for(const set of wisps)lock(set.map(c=>Vmm(...c)),6,.00054,.0019,13);
   }else if(id===2||id===4||id===8||id===5){
    // Sweep hair out from the part in layers, curving each end to the skull.
    const short=id===4,tied=id===5;
    for(let i=0;i<32;i++){
     const x=(tied?118:120)*(i/31-.5),u=x/63,edge=u*u;
     const turn=short?9*Math.sin(i*1.1):tied?-.06*x:id===8?Math.sign(x-5)*11*(1-edge):x>30?6:-19*(1-edge);
     const z=152-edge*33,root=1751+4*Math.sin(u*5.)-edge*6-(i%4);
     const y=(tied?1804:1812)+4.8*Math.sin(i*2.35)-edge*34;
     const h=short?7:tied?-4:7;
     lock([Vmm(x,root,z-10),
       Vmm(x+.23*turn,root+(tied?11:7),z+(tied?-3:1)),
       Vmm(x+.64*turn,root+(tied?25:18)+6*Math.sin(u*4),z+h),
       Vmm(x+.82*turn,y-13,z-11),Vmm(x*.87+.66*turn,y+2,91),
       Vmm(x*.81+.29*turn,y+2,49),Vmm(x*.73,y-17,10)],
       7,.00116,tied?.0023:.0038,14);
    }
    if(id===2||id===8){
     for(const s of [-1,1])for(let i=0;i<10;i++){
      const d=i*1.1;
      lock([Vmm(s*43,1788,107-d),Vmm(s*63,1768,127-d),
       Vmm(s*75,1742,106-d),Vmm(s*78,1725,84-d),
       Vmm(s*74,1713,62-d),Vmm(s*72,1695,47-d)],6,.001,.0035,10);
     }
    }
    if(id===8||id===5){
     for(const s of [-1,1]){
      const l=id===5?0:19;
      lock([Vmm(s*55,1758,120),Vmm(s*68,1736,121),
       Vmm(s*72,1711,111),Vmm(s*68,1690,111),
       Vmm(s*73,1676-l,109),Vmm(s*76,1667-l,103)],5,.00047,.0015,14);
     }
    }
   }else if(id===6){
    // Small ringlets on the hairline and on the gathered bun.
    for(let j=0;j<82;j++){
     const x=rnd()*128-64,e=x*x/4000;
     const z=147-32*e-rnd()*43;
     const y=1779-e*21-.55*(z-121)-3*rnd();
     const pts=[];
     for(let i=0;i<8;i++){
      const t=i*.99;
      pts.push(Vmm(x+5.9*Math.sin(t),y+3*i-7*Math.cos(t),z+6*Math.cos(t)-4*i));
     }
     lock(pts,4,.00113,.0021,11);
    }
    for(let j=0;j<58;j++){
     const a0=rnd()*6.28,off=rnd()*2.2;
     const ring=[];
     for(let k=0;k<8;k++){
      const a=a0+.12*Math.cos(k),q=off+.121*k,r=52+6*Math.sin(k);
      ring.push(Vmm(r*Math.sin(q)*Math.cos(a),1812+r*.95*Math.cos(q),-15+r*.86*Math.sin(q)*Math.sin(a)));
     }
     lock(ring,4,.00089,.0022,11);
    }
   }else if(id===7){
    for(const s of [-1,1])for(let j=0;j<30;j++){
     const h=j*.8,wiggle=3.*Math.sin(j*.68);
     lock([Vmm(s*(44+h*.46),1789-h*.91,81+wiggle),
       Vmm(s*(59+h*.54),1782-h*1.07,79+wiggle),
       Vmm(s*(71+h*.31),1760-h,91+wiggle),Vmm(s*(75+h*.23),1741-h,67),
       Vmm(s*75,1732-h,44),Vmm(s*69,1720-h,26)],5,.00082,.0026,11);
    }
   }
  }

  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(tone,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(ix);geo.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({color:strandTint[id],roughness:id?.72:.616,envMapIntensity:.22,side:T.DoubleSide,vertexColors:true});
  mat.onBeforeCompile=s=>{
   s.vertexShader='varying vec2 lockUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlockUV=uv;');
   s.fragmentShader='varying vec2 lockUV;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float line=lockUV.x*14.+sin(lockUV.y*5.)*1.6;
    if(abs(lockUV.x-.5)>.47+.03*sin(line*2.7))discard;
    diffuseColor.rgb*=.87+.28*cos(line)+.17*sin(line*2.7);
    `).replace('#include <opaque_fragment>',`
     // Preserve the diffuse hue of the fibres turned away from the key.
     float sideGlow=smoothstep(.15,.89,abs(dot(normal,normalize(vec3(-.86,.52,-.21)))))*smoothstep(-.05,.055,vViewPosition.x);
     outgoingLight+=sideGlow*vec3(.032,.015,.006);
     outgoingLight+=diffuseColor.rgb*(.18+.16*(1.-smoothstep(.0,.28,lockUV.y)));
     #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey=()=> 'hair-ribbons-pilot';
  const hair=new T.Mesh(geo,mat);anchor.add(hair);return hair;
 }
 // Build a raised, open collar from the neck cross-section. It carries the
 // same skin weights as the tunic, so its edges stay attached during a bend.
 function mandarinCollar(a,g){
  const pos=g.attributes.position,skin=g.attributes.skinIndex,weights=g.attributes.skinWeight;
  const xyz=[],ids=[],ws=[],colors=[],tri=[];
  const q=(i)=>({
   x:P.getX(i),y:P.getY(i),z:P.getZ(i),
   p:V().fromBufferAttribute(pos,i),
   bones:new Map(Array.from({length:4},(_,k)=>[skin.getComponent(i,k),weights.getComponent(i,k)]).filter(c=>c[1]>0))
  });
  const lerp=(a,b,t)=>{
   const bones=new Map();
   for(const [i,w] of a.bones)bones.set(i,w*(1-t));
   for(const [i,w] of b.bones)bones.set(i,(bones.get(i)||0)+w*t);
   return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t,
    p:a.p.clone().lerp(b.p,t),bones};
  };
  function cut(poly,fn){
   const out=[];
   for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],h=fn(a),k=fn(b);
    if(h>=0)out.push(a);
    if((h<0)!==(k<0))out.push(lerp(a,b,h/(h-k)));
   }
   return out;
  }
  function top(v){
   const f=smooth(.008,.102,v.z);
   return 1.543-.012*f+.005*smooth(.0,.076,Math.abs(v.x));
  }
  function panel(poly){
   if(poly.length<3)return;
   const start=xyz.length/3;
   for(const v of poly){
    const t=clamp(1+(v.y-top(v))/.039);
    const dir=V(v.p.x,0,v.p.z-.020).normalize();
    const out=v.p.addScaledVector(dir,.003+.005*t+.002*Math.sin(Math.PI*t));
    xyz.push(out.x,out.y,out.z);
    const bones=Array.from(v.bones).sort((a,b)=>b[1]-a[1]).slice(0,4);
    for(let i=0;i<4;i++){ids.push(bones[i]?.[0]||0);ws.push(bones[i]?.[1]||0)}
    const tone=.79+.35*t+.09*Math.sin(312.*out.x+113.*out.z);
    colors.push(tone,tone,tone);
   }
   for(let i=2;i<poly.length;i++)tri.push(start,start+i-1,start+i);
  }
  const index=g.index.array;
  for(let i=0;i<index.length;i+=3){
   const ia=index[i];
   if(P.getY(ia)<1.449||P.getY(ia)>1.59||Math.abs(P.getX(ia))>.139)continue;
   const poly=[ia,index[i+1],index[i+2]].map(q);
   const patch=cut(cut(poly,v=>top(v)-v.y),v=>v.y-top(v)+.039);
   if(patch.length<3)continue;
   if(patch.some(v=>Math.abs(v.x)<.035&&v.z>.05)){
    for(const s of [-1,1])panel(cut(patch,v=>s*v.x-.0006-.0032*smooth(-.035,0,v.y-top(v))));
   }else panel(patch);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(ws,4));
  geo.setIndex(tri);geo.computeVertexNormals();
  const mesh=new T.SkinnedMesh(geo,new T.MeshStandardMaterial({color:0x182d5c,envMapIntensity:.56,roughness:.93,vertexColors:true,side:T.DoubleSide}));
  mesh.frustumCulled=false;mesh.bind(a.skeleton,a.mesh.bindMatrix);mesh.normalizeSkinWeights();
  a.group.add(mesh);return mesh;
 }
 function prepare(a,id){
  const signals=new T.Vector4(),mat=faceMaterial(a.mesh.material,signals,id===0);
  const low=id?sculpt(a.mesh.geometry,id):likeness(a.mesh.geometry.clone()),high=densify(low);
  const variants=[low,high].map(g=>{
   expressions(g);
   const m=new T.SkinnedMesh(g,mat);
   m.frustumCulled=false;m.castShadow=true;m.receiveShadow=true;m.visible=false;
   m.bind(a.skeleton,a.mesh.bindMatrix);a.group.add(m);return m;
  });
  const collar=id?null:mandarinCollar(a,low);
  const hair=haircut(a,high,id);
  const eyes=newEyes(a,id);
  const mouth=new T.Mesh(new T.SphereGeometry(1,20,10),new T.MeshBasicMaterial({color:0x421717}));
  mouth.scale.set(.025,.0105,.011);
  mouth.position.set(0,1.614-1.648371,.143-.048395);
  a.bones.get('head').add(mouth);
  return {id,mouth,variants,signals,hair,eyes,collar,active:variants[1],focus:0,voice:0,tension:0,relief:0};
 }
 // One set of expression buffers, one skeleton, one visible haircut per
 // actor. Reuse the GPU buffers when the next patient takes a seat.
 function replacePatient(a,id){
  const d=a.study,low=sculpt(a.mesh.geometry,id),high=densify(low);
  const patches=[low,high];
  for(let i=0;i<2;i++){
   const geo=d.variants[i].geometry;
   for(const name of ['position','normal','portrait','fabricTone','color','contact']){
    const dst=geo.attributes[name],source=patches[i].attributes[name];
    dst.array.set(source.array);dst.needsUpdate=true;
   }
   geo.boundingBox=null;geo.boundingSphere=null;
  }
  d.hair.removeFromParent();d.hair.geometry.dispose();d.hair.material.dispose();
  d.hair=haircut(a,high,id);
  d.eyes[0].mesh.material.userData.iris.value.set(irisTint[id]);
  d.id=id;
 }
 function select(a,id,ready){
  const on=ready;
  if(on&&!a.study)a.study=prepare(a,id);
  if(on&&a.study.id!==id)replacePatient(a,id);
  a.studyOn=on;
  if(!a.study)return;
  a.mesh.visible=!on;
  const d=a.study;
  d.mouth.visible=on;
  if(d.collar)d.collar.visible=on;
  for(const m of a.accessories)if(id===0)m.visible=!on;
  for(const m of d.variants)m.visible=on&&m===d.active;
  d.hair.visible=on&&d.active===d.variants[1];
  for(const {old,mesh} of d.eyes){old.visible=!on;mesh.visible=on}
 }
 function faceMotion(a,tension,relief,blink,focus,voice,time=0){
  if(!a.studyOn)return;
  const d=a.study;
  const therapist=a.role==='therapist';
  const t=time*.001;
  // A soft second blink, with a different period and phase for each person.
  const second=therapist?Math.abs(t%7.91-3.18):Math.abs(t%8.36-5.67);
  const lid=.94*(1.-smooth(.018,.122,second))*(1.-blink);
  const inhale=Math.sin(1.38*t+(therapist?1.64:0)+.16*Math.sin(.53*t));
  const resolve=clamp(relief*(1.-.56*blink));
  const accent=clamp(voice*(.56+.38*Math.sin(10.4*t)));
  const softEye=clamp(.19+.15*inhale+.32*focus+.3*resolve);
  const question=clamp(.15+.11*inhale+.47*accent+.29*resolve+.05*Math.sin(3.12*t));
  const press=clamp(.17*tension+.12*focus+voice*(1.-accent)*.41+.38*resolve);
  const strain=clamp(.91*tension+focus*.36);
  for(const m of d.variants){
   const w=m.morphTargetInfluences;
   w[0]=strain;w[1]=resolve;w[2]=voice;w[3]=blink;
   w[4]=lid;w[5]=question;w[6]=press;w[7]=softEye;
  }
  d.signals.set(strain,resolve,voice,Math.max(blink,lid));
  d.focus=focus;d.voice=voice;d.tension=tension;d.relief=resolve;d.time=t;
 }
 const toHands=V(),wrist=V(),desired=new T.Quaternion(),aimAngles=new T.Euler();
 function glance(a,d){
  const therapist=a.role==='therapist';
  const t=d.time||0;
  // Fixations with brief saccades, a vertical component and a small convergence.
  const look=2.*smooth(.15,.26,t%3.73)-1.4*smooth(1.04,1.14,t%3.73)-.6*smooth(3.1,3.21,t%3.73);
  let pitch=-.005+.058*d.relief-.036*d.voice+.016*d.tension;
  let yaw=.046-.062*look+.038*d.voice;
  if(therapist&&d.focus>.10){
   toHands.setFromMatrixPosition(a.bones.get('wrist.L').matrixWorld);
   wrist.setFromMatrixPosition(a.bones.get('wrist.R').matrixWorld);
   a.bones.get('head').worldToLocal(toHands.lerp(wrist,.46+.049*look));
   toHands.y-=.039;toHands.z-=.086;
   pitch=clamp(-toHands.y/.34)*.186+.042;
   yaw=.241*Math.max(-1,Math.min(1,toHands.x/.201));
  }
  yaw+=.005*Math.sin(t*4.1);pitch+=.012*Math.cos(t*2.7)+.008*look;
  for(const {mesh} of d.eyes){
   const s=mesh.position.x>0?1:-1;
   desired.setFromEuler(aimAngles.set(pitch,yaw-s*(therapist?.026:.014),0));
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
 function refreshEyes(a){if(a.studyOn)glance(a,a.study)}
 return {select,faceMotion,sync,refreshEyes,landmarks:atlasFit};
}
