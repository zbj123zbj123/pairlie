// A Web Worker receives normalized sRGB bytes and the official checkpoint.
// All tensor offsets below refer to this one SHA-256 verified file.
// The pickle and ZIP metadata are never executed.
function pairlieWorker(wasm64){
  const offsets=[
    [[618432,625472],[625856,773440],[773824,921408],[921792,1069376],[1069760,1076800]],
    [[4992,11968],[470848,1076928],[1077248,1224768],[1225088,1372608],[1372928,1375296]],
    [[12352,19392],[19776,167360],[167744,315328],[315712,463296],[463680,470720]]
  ];
  self.onmessage=async ({data:{weights,width:w,height:h,rgba}})=>{
    try{
      if(!(w>=2&&h>=2&&w*h<=300000&&weights.byteLength===1377483))throw Error('Invalid input dimensions or model');
      const {instance:{exports:net}}=await WebAssembly.instantiate(Uint8Array.from(atob(wasm64),c=>c.charCodeAt(0)),{env:{expf:Math.exp}});
      const bytes=w*h*4*4;
      const wt=net.base(),input=wt+1377536,proj=input+bytes,light=proj+bytes,ref=light+bytes,a=ref+bytes,b=a+bytes*16;
      const pages=Math.ceil((b+bytes*16-net.memory.buffer.byteLength)/65536);
      if(pages>0)net.memory.grow(pages);
      const mem=net.memory.buffer;
      new Uint8Array(mem,wt,weights.byteLength).set(new Uint8Array(weights));
      const pixels=new Float32Array(mem,input,w*h*4);
      for(let i=0;i<rgba.length;i++)pixels[i]=rgba[i]/255;
      for(let n=0;n<3;n++){
        let src=n?proj:input;
        for(let i=0;i<5;i++){
          const [weight,bias]=offsets[n][i];
          const dst=i===4?[proj,light,ref][n]:i%2?b:a;
          net.conv(src,dst,wt+weight,wt+bias,w,h,i?64:3,i!==4?64:n===1?1:3);
          src=dst;
          self.postMessage({step:n*5+i+1});
        }
      }
      const floats=new Float32Array(mem);
      const L=new Float32Array(w*h),R=new Float32Array(3*w*h);
      for(let j=0;j<w*h;j++){
        L[j]=floats[light/4+j*4];
        for(let c=0;c<3;c++)R[j*3+c]=floats[ref/4+j*4+c];
      }
      self.postMessage({L,R},[L.buffer,R.buffer]);
    }catch(e){self.postMessage({error:e.message})}
  };
}