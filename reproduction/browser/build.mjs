// node reproduction/browser/build.mjs [path-to-zig]
import {spawnSync} from 'node:child_process';
import {readFileSync, writeFileSync, mkdtempSync, unlinkSync, rmdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const dir=fileURLToPath(new URL('.',import.meta.url));
const path=mkdtempSync(join(tmpdir(),'pair-wasm-'));
const wasm=join(path,'net.wasm');
const args=['cc','-target','wasm32-freestanding','-O3','-msimd128','-fno-builtin','-nostdlib','-fno-strict-aliasing','-Wl,--no-entry','-Wl,--export-memory','-Wl,--export=conv','-Wl,--export=base','-Wl,--strip-all','-o',wasm,join(dir,'conv.c')];
const cc=spawnSync(process.argv[2]||'zig',args,{stdio:'inherit',windowsHide:true});
if(cc.status!==0)throw cc.error||Error('Compiler failed');
const payload=readFileSync(wasm).toString('base64');
const src=readFileSync(join(dir,'worker.js'),'utf8').replaceAll('\r\n','\n');
const code='// Generated from reproduction/browser. Contains the CPU kernel without learned weights.\nwindow.PAIR_WORKER='+JSON.stringify(src+'\npairlieWorker("'+payload+'");')+';\n';
writeFileSync(join(dir,'../../dist/pair-worker.js'),code);
unlinkSync(wasm);rmdirSync(path);
