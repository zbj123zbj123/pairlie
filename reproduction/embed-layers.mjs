// Generate self-contained maps for browsers that restrict file:// canvas access.
import {readFileSync,writeFileSync} from 'node:fs';
const root=new URL('../dist/',import.meta.url);
const src={};
for(const scene of ['fuji','canals','dusk','shinjuku','aurora','boat']){
  src[scene]=['L','R'].map(k=>'data:image/webp;base64,'+readFileSync(new URL('assets/'+scene+'-'+k+'.webp',root)).toString('base64'));
}
writeFileSync(new URL('offline.js',root),'window.PAIR_MAPS='+JSON.stringify(src)+';\n');