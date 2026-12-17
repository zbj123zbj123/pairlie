/**
 * Generates framework.svg and network.svg. Run with Node 18+ once the Fuji
 * image and PairLIE maps are present in dist/assets. No network access.
 *
 * Sources for the labels, equations and actual computation graph:
 * https://openaccess.thecvf.com/content/CVPR2023/papers/Fu_Learning_a_Simple_Low-Light_Image_Enhancer_From_Paired_Low-Light_Instances_CVPR_2023_paper.pdf
 * https://github.com/zhenqifu/PairLIE/blob/main/net/net.py
 * https://github.com/zhenqifu/PairLIE/blob/main/main.py
 * https://github.com/zhenqifu/PairLIE/blob/main/utils.py
 * https://github.com/zhenqifu/PairLIE/blob/main/eval.py
 *
 * X and gamma are i and lambda in the paper. P-Net is N_net in the code.
 * Miniature training scenes are original vector illustrations. The Fuji
 * photographs and intermediate maps illustrate inference only.
 */
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const assets=fileURLToPath(new URL('../dist/assets/',import.meta.url));
const ink='#1a2b40', line='#32465e', secondary='#475d74', fine='#cfdae5';
const projection={text:'#106c5b', stroke:'#368c78', light:'#d9f4ec', pale:'#effaf6', mid:'#95deca'};
const illumination={text:'#895116', stroke:'#be8038', light:'#ffedc5', pale:'#fff9ed', mid:'#ffcf78'};
const reflectance={text:'#5c459a', stroke:'#8063b8', light:'#eee7fb', pale:'#f8f5fe', mid:'#c5b3ee'};
const math=s=>`<tspan class="math">${s}</tspan>`;
const low=s=>`<tspan dy="5" font-size="72%">${s}</tspan><tspan dy="-5">&#8203;</tspan>`;
const top=s=>`<tspan dy="-10" font-size="75%">${s}</tspan><tspan dy="10">&#8203;</tspan>`;
const obj=id=>math('ℒ'+(id?low(id):''));
const en=math('I'+low('en')), corrected=math('L'+top('γ'));
const full=`${en} = ${corrected} ⊙ ${math('R')}`;

const items=[];
const add=s=>items.push(s);
const text=(x,y,t,sz=20,w=400,c=ink,a='middle')=>
  add(`<text x="${x}" y="${y}" font-size="${sz}" font-weight="${w}" text-anchor="${a}" fill="${c}">${t}</text>`);
const start=(x,y,t,sz=20,w=400,c=ink)=>text(x,y,t,sz,w,c,'start');
const end=(x,y,t,sz=20,w=400,c=ink)=>text(x,y,t,sz,w,c,'end');
const rect=(x,y,w,h,bg,stroke='none',r=0,lw=1.6,extra='')=>add(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${bg}" stroke="${stroke}" stroke-width="${lw}" ${extra}/>`);
const path=(d,c=line,arrow=true,width=2.1,other='')=>add(`<path d="${d}" stroke="${c}" fill="none" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" ${arrow?'marker-end="url(#arrow)"':''} ${other}/>`);
const rule=d=>path(d,fine,false,1.6);
const dot=(x,y,r=4,c=line)=>add(`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`);
function open(h,title,desc){
  items.length=0;
  add(`<svg xmlns="http://www.w3.org/2000/svg" width="1480" height="${h}" viewBox="0 0 1480 ${h}" role="img" aria-labelledby="title desc">
<title id="title">${title}</title><desc id="desc">${desc}</desc>
<defs>
<style>text{font-family:Arial,Helvetica,sans-serif}.math{font-family:'Times New Roman','Cambria Math',serif;font-style:italic;font-weight:400}</style>
<marker id="arrow" viewBox="0 0 10 8" refX="9.5" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path fill="${line}" d="M0 0 L10 4 L0 8Z"/></marker>
<marker id="purple" viewBox="0 0 10 8" refX="9.5" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path fill="${reflectance.text}" d="M0 0 L10 4 L0 8Z"/></marker>
</defs>`);
  rect(0,0,1480,h,'white');
}
function save(name){
  add('</svg>');
  const file=join(assets,name+'.svg');
  writeFileSync(file,items.join('\n'));
  console.log('Wrote '+file);
}
function photo(key,x,y,w){
  const data=readFileSync(join(assets,'fuji-'+key+'.webp')).toString('base64');
  const h=w*9/16;
  add(`<image x="${x}" y="${y-h/2}" width="${w}" height="${h}" href="data:image/webp;base64,${data}" preserveAspectRatio="xMidYMid slice"/>`);
  rect(x,y-h/2,w,h,'none','#607189',0,1);
}
function moduleBox(label,x,y,w,c){
  rect(x,y-23,w,46,c.light,c.stroke,7);
  text(x+w/2,y+7,label,21,700,c.text);
}
function tensor(x,y,label,c){
  add(`<circle cx="${x}" cy="${y}" r="26" fill="${c.pale}" stroke="${c.stroke}" stroke-width="1.8"/>`);
  text(x,y+8,math(label),26,400,c.text);
}
// Two aligned illustrations let the diagram explain exposure changes without
// misrepresenting enhanced photos as paired observations from a training set.
function drawScene(x,y,k){
  add(`<g transform="translate(${x} ${y-41})"><defs>
    <linearGradient id="sky${k}" x2="0" y2="1">
      <stop stop-color="${k===1?'#182443':'#354970'}"/>
      <stop offset="1" stop-color="${k===1?'#65516a':'#ce9080'}"/>
    </linearGradient>
  </defs>`);
  rect(0,0,148,82,'url(#sky'+k+')');
  dot(115,16,6,k===1?'#d8d0b6':'#fff1c3');
  for(const [x,y] of [[20,30],[33,17],[127,37],[65,11],[19,12],[95,26]]) dot(x,y,.85,'#fbe9c3');
  const fill=(d,c)=>add(`<path d="${d}" fill="${c}"/>`);
  fill('M0 41L17 37 30 43 70 21 115 44 137 34 148 39V68H0Z',k===1?'#283452':'#565f83');
  fill('M49 33L70 21 91 32 79 29 82 34 68 28 59 33 62 29Z',k===1?'#766c7b':'#e7bec1');
  fill('M0 35Q46 58 81 52Q117 55 148 39V58H0Z',k===1?'#101d32':'#263955');
  rect(0,58,148,24,k===1?'#1d2e4a':'#445e80');
  for(const [cx,w] of [[8,16],[40,9],[76,16],[107,12],[119,10],[130,16]]){
    rect(cx,53,w,7,k===1?'#10192e':'#1f293f');
    fill(`M${cx-2} 53l${w/2+2} -6 ${w/2+2} 6Z`,k===1?'#0b1224':'#15243f');
    for(let i=2;i<w-1;i+=5){
      const lit=k===1?'#d4985a':'#ffd88d';
      rect(cx+i,55,2,3,lit);
      for(let j=1;j<(cx+i)%5+2;j++) rect(cx+i-.8*(j%2),61+j*2,2+j%2,1,lit,'none',0,0,'opacity=".58"');
    }
  }
  fill('M0 64L17 66 32 72 63 82H0ZM148 66L121 75 103 82H148Z',k===1?'#0e192b':'#15243d');
  add('</g>');
}
open(730,'PairLIE training and inference',
 'Training uses two aligned low-light views of one scene. Projection and Retinex losses apply to the first view, while reflectance consistency links the views. At inference one input suffices. Adjust the predicted illumination and multiply it by the reflectance.');
start(26,39,'Paired training',26,700);
end(807,38,'Same scene, different exposures',19,400,secondary);
rule('M834 19V379');
rect(223,77,424,299,'#f8fafc','#a5b6c8',12,1.6,'stroke-dasharray="7 6"');
rect(342,59,186,33,'white');
text(435,83,'Shared weights',19,700,secondary);
rule('M250 226H619');
for(const [j,y] of [[1,151],[2,301]]){
  const n=j===1?'₁':'₂';
  drawScene(26,y,j);
  text(100,y+67,j===1?'Short exposure':'Longer exposure',18,400,secondary);
  path(`M174 ${y}H245`);
  text(200,y-11,math('I'+n),25);
  moduleBox('P-Net',247,y,105,projection);
  path(`M352 ${y}H391`);
  tensor(419,y,'X'+n,projection);
  path(`M445 ${y}H478`,line,false);
  dot(478,y);
  for(const [name,palette,dir] of [['L',illumination,-1],['R',reflectance,1]]){
    const branchY=y+dir*(j===1?35:-35);
    path(`M478 ${y}V${branchY}H515`);
    moduleBox(name+'-Net',516,branchY,105,palette);
    path(`M621 ${branchY}H682`);
    tensor(710,branchY,name+n,palette);
  }
}
path('M736 186H780V266H736',reflectance.text,false,2.2);
dot(780,226,4,reflectance.text);
path('M780 226H859',reflectance.text,false,2.2,'marker-end="url(#purple)"');
start(864,39,'Training objective',25,700);
end(1453,39,`${obj('')} = 500${obj('P')} + ${obj('C')} + ${obj('R')}`,25);
rule('M865 66H1453');
start(885,107,'Projection',22,700,projection.text);
end(1433,107,`${obj('P')} = MSE(${math('I₁, X₁')})`,22);
start(885,143,'Keep the projected image close to its input.',20,400,secondary);
rect(863,174,591,103,reflectance.pale,reflectance.mid,10);
start(885,214,'Reflectance consistency',22,700,reflectance.text);
end(1433,214,`${obj('C')} = MSE(${math('R₁, R₂')})`,22);
start(885,251,'Match reflectance across the two exposures.',20,400,secondary);
start(885,319,'Retinex constraints',22,700,illumination.text);
end(1433,319,`${obj('R')}  (${math('X₁, L₁, R₁, I₁')})`,22);
start(885,357,`Reconstruct ${math('X₁')} from ${math('L₁')} ⊙ ${math('R₁')} and regularize illumination.`,20,400,secondary);
rule('M26 408H1454');
start(26,452,'Single-image inference',26,700);

end(1454,450,full+'　　 '+math('γ')+' = 0.2',26);
const cy=590;
photo('low',26,cy,184);
text(118,527,math('I'),26);
text(118,675,'Low-light input',19,600);
path('M210 590H245');
moduleBox('P-Net',246,cy,107,projection);
path('M353 590H389');
photo('x',390,cy,184);
text(482,527,math('X'),26);
text(482,675,'Projection',19,600,projection.text);
path('M574 590H607',line,false);
dot(607,cy);
for(const [y,tag,name,palette] of [[533,'L','Illumination',illumination],[647,'R','Reflectance',reflectance]]){
  path(`M607 590V${y}H642`);
  moduleBox(tag+'-Net',643,y,106,palette);
  path(`M749 ${y}H783`);
  photo(tag,784,y,152);
  text(956,y-11,math(tag),24,400,palette.text);
  text(860,y+(tag==='L'?-52:66),name,18,600,palette.text);
}
path('M936 533H990');
rect(991,503,130,60,illumination.pale,illumination.stroke,7);
text(1056,542,corrected,30,400,illumination.text);
text(1056,492,'Adjust',18,600,illumination.text);
path('M1121 533H1180V568');
path('M936 647H1180V612');
add('<circle cx="1180" cy="590" r="20" stroke="'+line+'" stroke-width="2.1" fill="white"/>');
dot(1180,cy,4.4);
path('M1200 590H1268');
photo('pair',1269,cy,184);
text(1361,527,en,26);
text(1361,675,'Enhanced RGB',19,600);
save('framework');

// Learnable parameter counts include one bias per output channel.
const parameters=n=>9*3*64+64 + 3*(9*64*64+64) + 9*64*n+n;
const format=n=>n.toLocaleString('en-US');
const total=2*parameters(3)+parameters(1);
open(700,'PairLIE convolutional architecture',
  'P-Net projects the input into RGB. Both L-Net and R-Net receive this projection. Each subnetwork has four hidden 64-channel convolutional layers with ReLU followed by a sigmoid output layer. L-Net has one output channel. P-Net and R-Net each have three.');
start(26,39,'Three fully convolutional networks',26,700);
end(1454,38,'15 convolutions across '+format(total)+' trainable parameters',20,600,secondary);
rule('M26 61H1454');
// Axonometric stacks distinguish the hidden feature maps from the final readouts.
function feature(x,y,n,palette){
  const depth=n===64?5:n===3?3:1;
  for(let j=depth-1;j>=0;j--) {
    const dx=(j-(depth-1)/2)*4.4;
    const dy=dx*.46;
    add(`<path d="M${x-16+dx} ${y-24-dy}l32 -10 v58 l-32 10 Z" stroke="${palette.stroke}" fill="${j===0?palette.mid:palette.light}" stroke-width="1.5" stroke-linejoin="round"/>`);
    if(j===0){
      for(let t=1;t<4;t++){
        path(`M${x-16+dx} ${y-24-dy+t*14.5}l32 -10`,palette.stroke,false,.7,'opacity=".55"');
        path(`M${x-16+dx+t*8} ${y-24-dy-t*2.5}v58`,palette.stroke,false,.7,'opacity=".55"');
      }
    }
  }
}
function net(x,y,name,role,k,palette) {
  const w=466,h=218;
  rect(x,y-h/2,w,h,palette.pale,palette.stroke,11);
  start(x+20,y-73,name,22,700,palette.text);
  start(x+106,y-73,role,19,400,palette.text);
  end(x+w-20,y-73,format(parameters(k))+' params',18,600,palette.text);
  path(`M${x+18} ${y-55}H${x+w-18}`,palette.mid,false,1.5);
  for(let i=0;i<5;i++){
    const cx=x+53+i*90;
    const out=i===4?k:64;
    feature(cx,y-1,out,palette);
    text(cx,y+62,(i===0?'3':'64')+' → '+out,18,700,palette.text);
    text(cx,y+88,i===4?'Sigmoid':'ReLU',17,400,secondary);
    if(i<4)path(`M${cx+32} ${y}h${i!==3?25:31}`,line,true,1.8);
  }
}
photo('low',20,304,132);
text(86,250,math('I'),27);
text(86,370,'Input',19,700);
text(86,396,'H × W × 3',18,400,secondary);
path('M152 304H179');
net(180,304,'P-Net','Projection',3,projection);
path('M646 304H674');
photo('x',675,304,116);
text(733,255,math('X'),27);
text(733,366,'Projection',19,700,projection.text);
text(733,392,'H × W × 3',18,400,secondary);
path('M791 304H815',line,false);
dot(815,304);
for(const [y,id,role,k,c] of [[190,'L','Illumination',1,illumination],[434,'R','Reflectance',3,reflectance]]){
  path(`M815 304V${y}H846`);
  net(847,y,id+'-Net',role,k,c);
  path(`M1313 ${y}H1341`);
  photo(id,1342,y,117);
  text(1400,y-49,math(id),27);
  text(1400,y+64,'H × W × '+k,18,600,c.text);
}
start(30,117,'Input projection',21,700,projection.text);
start(30,153,math('X')+' = P-Net('+math('I')+')',24);
start(295,117,'Shared input to both branches',21,700,secondary);
start(295,153,math('L')+' = L-Net('+math('X')+')',24);
start(530,153,math('R')+' = R-Net('+math('X')+')',24);
rect(24,454,755,89,'#f5f8fc','#d5dee8',9);
start(45,491,'Recomposition',20,700);
start(45,522,'Broadcast the illumination map across all three color channels.',18,400,secondary);
end(752,491,full,25);
rule('M26 575H1454');
rule('M500 600V673M966 600V673');
start(26,616,'Convolution',20,700);
start(26,648,'3 × 3 kernels with stride 1 and one pixel',19);
start(26,674,'of reflection padding preserve H × W.',19);
start(527,616,'Activation',20,700);
start(527,648,'ReLU follows each hidden convolution.',19);
start(527,674,'Sigmoid maps the output to [0, 1].',19);
start(994,616,'Parameters per layer',20,700);
start(994,648,`(9 × ${math('C'+low('in'))} + 1) × ${math('C'+low('out'))}`,23);
start(994,674,'Each output channel has one bias.',19);
save('network');

