import {createCanvas,loadImage} from '@napi-rs/canvas';
import {writeFileSync} from 'node:fs';
const side=2048,n=side/2, canvas=createCanvas(side,side), ctx=canvas.getContext('2d');
const a=ctx.createImageData(side,side), b=ctx.createImageData(side,side);
let seed=10613;
const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
const tex=async file=>{
 const img=await loadImage(file);if(img.width!==side||Math.abs(img.height-side)>36)throw Error(file);
 ctx.drawImage(img,0,0,n,n);return ctx.getImageData(0,0,n,n).data;
};
const names=['cotton_jersey','denim_fabric_04','leather_white','pores'];
for(let j=0;j<4;j++){
 const file='surfaces/'+names[j]+'_';
 const [al,norm,arm]=j!==3?await Promise.all(['Diffuse','nor_gl','arm'].map(k=>tex(file+k+'.jpg'))):[];
 let mean=0,ao=0,rough=0;
 if(al)for(let l=0;l<al.length;l+=4){mean+=(al[l]*.25+al[l+1]*.58+al[l+2]*.17)/(n*n);ao+=arm[l]/(n*n);rough+=arm[l+1]/(n*n)}
 console.log(names[j],mean,ao,rough);
 const grain=new Float32Array(n*n);
 for(let i=0;i<n*n;i++)grain[i]=rand()**5;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const src=(x+y*n)*4, dst=(x+(j%2)*n+(y+Math.floor(j/2)*n)*side)*4;
  const p=grain[y*n+x],m=grain[y*n+(x+1)%n],v=grain[((y+1)%n)*n+x];
  const tone=al?((al[src]*.25+al[src+1]*.58+al[src+2]*.17)/mean-1):(.15-p)*.11;
  a.data[dst]=Math.max(48,Math.min(210,128+tone*166));
  a.data[dst+1]=al?arm[src]:254-34*p;
  a.data[dst+2]=al?arm[src+1]:149+16*(m-v);
  b.data[dst]=al?norm[src]:128+(p-m)*32;
  b.data[dst+1]=al?norm[src+1]:128+(v-p)*32;
  b.data[dst+2]=al?norm[src+2]:254;
  a.data[dst+3]=b.data[dst+3]=255;
 }
}
for (const [name,img] of [['trame',a],['normales',b]]){
 ctx.putImageData(img,0,0);
 writeFileSync('surfaces/'+name+'.png',canvas.toBuffer('image/png'));
 const reduced=createCanvas(1024,1024);
 reduced.getContext('2d').drawImage(canvas,0,0,1024,1024);
 writeFileSync('../../assets/matiere/'+name+'.webp',reduced.toBuffer('image/webp',93));
}
