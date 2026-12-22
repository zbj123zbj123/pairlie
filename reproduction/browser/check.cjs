// Exercise exactly the worker delivered by the website with a raw RGBA test input.
const fs=require('node:fs'),vm=require('node:vm');
const [image,width,height,model,out]=process.argv.slice(2);
const bytes=new Uint8ClampedArray(fs.readFileSync(image));
const weights=new Uint8Array(fs.readFileSync(model)).buffer;
const window={};
vm.runInNewContext(fs.readFileSync(__dirname+'/../../dist/pair-worker.js','utf8'),{window});
const self={postMessage({L,R,error}) {
  if(error)throw Error(error);
  if(L){fs.writeFileSync(out+'L.bin',new Uint8Array(L.buffer));fs.writeFileSync(out+'R.bin',new Uint8Array(R.buffer))}
}};
vm.runInNewContext(window.PAIR_WORKER,{self,atob,WebAssembly});
console.time('WASM');
self.onmessage({data:{weights,width:Number(width),height:Number(height),rgba:bytes}}).then(()=>console.timeEnd('WASM'));
