// Basis Universal (Apache 2.0, bundled with Three r160). No third-party requests.
importScripts('basis_transcoder.js');
async function bytes(url){
 const response=await fetch(url);
 if(!response.ok)throw Error(url);
 return response.arrayBuffer();
}
self.onmessage=async({data:format})=>{
 try{
  const [basis,...sources]=await Promise.all([
   bytes('basis_transcoder.wasm').then(wasmBinary=>BASIS({wasmBinary})),
   bytes('../assets/matiere/trame.ktx2'),bytes('../assets/matiere/normales.ktx2')
  ]);
  basis.initializeBasis();
  const transfer=[];
  const maps=sources.map(src=>{
   const f=new basis.KTX2File(new Uint8Array(src));
   try{
    if(!f.isValid()||f.getWidth()!==2048||f.getHeight()!==2048||f.getLevels()!==12||!f.startTranscoding())throw Error('KTX2');
    return Array.from({length:f.getLevels()},(_,i)=>{
     const data=new Uint8Array(f.getImageTranscodedSizeInBytes(i,0,0,format));
     if(!f.transcodeImage(data,i,0,0,format,0,-1,-1))throw Error('Basis');
     transfer.push(data.buffer);
     return {width:f.getWidth()>>i,height:f.getHeight()>>i,data};
    });
   }finally{f.close();f.delete()}
  });
  self.postMessage(maps,transfer);
 }catch(e){self.postMessage(null)}
};
