'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const on = (s, event, fn) => $(s).addEventListener(event, fn);
const text = (s, value) => $(s).textContent = value;
const press = (el, yes) => el.setAttribute('aria-pressed', String(yes));
const scenes=[
  ['fuji','Mount Fuji',null,null,'69%'],
  ['shinjuku','Shinjuku','Marek Okon','2m6wr8qMiio','59%'],
  ['aurora','Iceland','Alexandros Giannakakis','2NAlnB5B6_M','56%'],
  ['canals','Amsterdam','Ari Dinar','xMUevhbO8pk','42%'],
  ['boat','Moonlit canal','Fabio Sasso','Cly3Sge5SFM','58%'],
  ['dusk','Canal houses','mana5280','UFiOlbnsRt0','51%']
];
let heroIndex=0, labIndex=5, metric='psnr_db';
const hero=$('#home'), bar=$('#bar'), mobile=matchMedia('(max-width:650px)');
const nameAt=i=>scenes[i][1];
const icon=(s,id)=>$(s+' use').setAttribute('href','#i-'+id);
const sections=$$('nav a').map(a=>$(a.hash));
function menu(open) {
  bar.classList.toggle('open',open);
  $('#menu').setAttribute('aria-expanded',String(open));
  icon('#menu',open?'close':'menu');
}
on('#menu','click',()=>menu(!bar.classList.contains('open')));
$$('nav a,.logo').forEach(a=>a.onclick=()=>menu(false));
function trackScroll(){
  bar.classList.toggle('solid',scrollY>24);
  const index=scrollY+innerHeight>=document.documentElement.scrollHeight-4 ? sections.length-1 :
    Math.max(0,sections.findLastIndex(s=>s.getBoundingClientRect().top<=innerHeight*.37));
  $$('nav a').forEach((a,i)=>a.classList.toggle('active',index===i));
}
window.addEventListener('scroll',trackScroll,{passive:true});
window.addEventListener('resize',trackScroll);
trackScroll();
document.addEventListener('click',e=>{if(!bar.contains(e.target))menu(false)});
function focusView(on){
  document.body.classList.toggle('pure',on);
  icon('#focus',on?'close':'full');
  press($('#focus'),on);
  $('#focus').title=on?'Exit comparison':'View comparison only';
  $('#focus').setAttribute('aria-label',$('#focus').title);
  $('.intro').inert=bar.inert=$('#hero-list').inert=on;
  $$('main>section:not(#home),footer').forEach(el=>el.inert=on);
  if(on)window.scrollTo({top:0,behavior:'instant'});
}
on('#focus','click',()=>focusView(!document.body.classList.contains('pure')));
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){menu(false);if(document.body.classList.contains('pure'))focusView(false)}
});
function split(el,value){
  const r=el.querySelector('.slider');
  r.value=value;
  el.style.setProperty('--cut',r.value+'%');
  const legend=el.querySelector('.hero-legend');
  if(legend){
    el.classList.toggle('over-title',value<54);
    const pad=mobile.matches?123:162;
    legend.hidden=Math.min(value,100-value)*el.clientWidth/100<pad;
  }
  r.setAttribute('aria-valuetext','Input '+r.value+'%');
}
$$('.slider').forEach(input=>{
  const el=input.parentNode;
  const update=()=>split(el,input.valueAsNumber);
  input.oninput=update;
  if(el===hero){
    input.addEventListener('pointerdown',()=>document.body.classList.add('dragging'));
    const release=()=>document.body.classList.remove('dragging');
    for(const type of ['pointerup','pointercancel','blur'])window.addEventListener(type,release);
    input.addEventListener('keydown',e=>{if(e.key.startsWith('Arrow'))document.body.classList.add('dragging')});
    input.addEventListener('keyup',release);
  }
  update();
});
const resetSplit=()=>split(hero,mobile.matches?50:57);
window.addEventListener('resize',()=>split(hero,$('#home .slider').valueAsNumber));
mobile.addEventListener('change',resetSplit);
resetSplit();
function addChoices(id,count,choose) {
  scenes.slice(0,count).forEach((entry,i)=>{
    const button=document.createElement('button');
    button.className='shot';
    const image=new Image();
    image.src='assets/'+entry[0]+'-sm.webp';image.alt='';
    button.append(image);
    button.onclick=()=>choose(i);
    $(id).append(button);
  });
}
function markChoices(){
  for(const [list,active] of [['#hero-list',heroIndex],['#lab-list',labIndex]]){
    $$(list+' button').forEach((button,i)=>{
      button.setAttribute('aria-label',nameAt(i)); button.title=nameAt(i);
      press(button,i===active);
    });
  }
  text('#scene-title',nameAt(heroIndex)+(heroIndex===0?' · AI-generated':''));
  $('#panorama .low').alt=$('#scene-title').textContent;
  $('#panorama .enhanced').alt=nameAt(heroIndex)+' enhanced with PairLIE';
}
let heroToken=0;
async function chooseHero(i){
  const token=++heroToken;
  const scene=scenes[i];
  const imgs=['low','pair'].map((part,j)=>{
    const im=new Image();
    im.src='assets/'+scene[0]+'-'+part+'.webp';
    im.className='scene '+(j?'enhanced':'low');
    return im;
  });
  try {
    await Promise.all(imgs.map(im=>im.decode()));
    if(token!==heroToken)return;
    heroIndex=i;
    hero.classList.toggle('lit-scene',i===1||i===3);
    $('#panorama').replaceChildren(...imgs);
    hero.style.setProperty('--mobile',scene[4]+' center');
    hero.style.setProperty('--focal',i===0?'center 33%':'center');
    if(!matchMedia('(prefers-reduced-motion:reduce)').matches)$('#panorama').animate([{opacity:.48},{opacity:1}],{duration:370});
    resetSplit();markChoices();
  } catch {text('#scene-title','Scene could not load. Try again.')}
}
addChoices('#hero-list',4,chooseHero);
addChoices('#lab-list',6,i=>loadLayers(i));
markChoices();
on('#watch','click',()=>{$('#reel').pause();$('#movie').showModal();$('#movie video').play().catch(()=>{})});
on('#movie','close',()=>{$('#movie video').pause();$('#movie video').currentTime=0});
on('#credits','click',()=>$('#sources').showModal());
$$('dialog').forEach(d=>{
  d.querySelector('.close').onclick=()=>d.close();
  d.onclick=e=>{if(e.target===d){const b=d.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)d.close()}};
});

let timer;
on('#copy','click',async()=>{
  let ok=false;
  try{await navigator.clipboard.writeText($('#citation-text').textContent);ok=true}
  catch{
    const selection=window.getSelection(),r=document.createRange();
    r.selectNodeContents($('#citation-text'));selection.removeAllRanges();selection.addRange(r);
    try{ok=document.execCommand('copy')}catch{}
    if(ok)selection.removeAllRanges();
  }
  icon('#copy',ok?'check':'copy');text('#copy span',ok?'Copied':'Copy selected text');
  clearTimeout(timer);timer=setTimeout(()=>{icon('#copy','copy');text('#copy span','Copy')},2200);
});
function addCredits(){
  scenes.slice(1).forEach((entry,index)=>{
    const a=document.createElement('a');a.href='https://unsplash.com/photos/'+entry[3];a.rel='noopener';a.target='_blank';
    const label=document.createElement('span');label.textContent=nameAt(index+1);
    a.append(label,entry[2]);$('#source-links').append(a);
  });
}
addCredits();
// Film and result inspection
(() => {
  const reel=$('#reel');
  const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
  if(!reduced) {
    const observer=new IntersectionObserver(list=>{
      const visible=list[0].isIntersecting;
      if(!visible)reel.pause();
      else if(!$('#movie').open&&reel.currentTime===0)reel.play().catch(()=>{});
    },{threshold:.35});
    observer.observe(reel);
  }
  const photos=[
    ['shinjuku','Billboards in Shinjuku',72,33,'Track the stripe pattern and the lettering. The reflectance map shows which edges the model associates with the sign.'],
    ['boat','Boats under the streetlights',30,59,'Move the box from a dark hull to a lamp. Notice how the contrast between them changes after reconstruction.'],
    ['aurora','Snow under the northern lights',60,62,'Follow the boundary between snow and sky. Look for fine variations that remain in the reflectance layer.'],
    ['canals','Canal houses after dark',45,38,'Compare the lines of the windows across all four views. Fine brickwork and surface noise can look similar.'],
    ['dusk','Noise along the waterline',42,69,'Inspect the darkest parts of the boat. The same correction that reveals edges can also make speckles more visible.']
  ];
  const locator=$('#locator'), images=$$('.quad .crop img');
  let active=0, centerX=0,centerY=0;
  const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
  function locate(){
    const zoom=Number($('#magnify').value);
    const span=100/zoom;
    const x=clamp(centerX-span/2,0,100-span);
    const y=clamp(centerY-span/2,0,100-span);
    Object.assign($('#frame').style,{left:x+'%',top:y+'%',width:span+'%',height:span+'%'});
    images.forEach(im=>Object.assign(im.style,{
      width:zoom*100+'%',height:zoom*100+'%',
      left:-x*zoom+'%',top:-y*zoom+'%'
    }));
    text('#zoom-value',zoom+'×');
  }
  function resetCrop(){
    [, ,centerX,centerY]=photos[active];
    $('#magnify').value='4';
    locate();
  }
  function pick(i){
    active=i;
    const [file,heading,,,caption]=photos[i];
    $('#inspect-main').src='assets/'+file+'-low.webp';
    $('#inspect-main').alt=heading;
    ['low','x','R','pair'].forEach((tag,j)=>{
      images[j].src='assets/'+file+'-'+tag+'.webp';
    });
    text('#detail-name',heading);text('#detail-caption',caption);
    $$('#photo-picks button').forEach((b,n)=>press(b,n===i));
    resetCrop();
  }
  photos.forEach(([key,heading],i)=>{
    const b=document.createElement('button'),img=new Image();
    b.className='shot';b.setAttribute('aria-label',heading);b.title=heading;
    img.src='assets/'+key+'-sm.webp';img.alt='';
    b.append(img);b.onclick=()=>pick(i);
    $('#photo-picks').append(b);
  });
  function position(e){
    const rect=locator.getBoundingClientRect();
    centerX=clamp((e.clientX-rect.left)/rect.width*100,0,100);
    centerY=clamp((e.clientY-rect.top)/rect.height*100,0,100);
    locate();
  }
  locator.onpointerdown=e=>{locator.setPointerCapture(e.pointerId);position(e)};
  locator.onpointermove=e=>{if(locator.hasPointerCapture(e.pointerId))position(e)};
  locator.onkeydown=e=>{
    const delta={ArrowLeft:[-2,0],ArrowRight:[2,0],ArrowDown:[0,2],ArrowUp:[0,-2]}[e.key];
    if(!delta)return;
    e.preventDefault();
    centerX=clamp(centerX+delta[0],0,100);centerY=clamp(centerY+delta[1],0,100);
    locate();
  };
  on('#reset-frame','click',resetCrop);
  on('#magnify','input',locate);
  pick(0);

})();

// A walkthrough of the model's recorded outputs.
const phases=[
 ['I','Input','low','A single low-light frame','The camera recorded the shop signs and the shadows in a single exposure. The second image used in training is unnecessary here.'],
 ['X','Project','x','Project the input','P-Net learns which image features interfere with decomposition. Compare this filtered frame with the original along dark edges.'],
 ['L','Light','L','Estimate the illumination','L-Net predicts one light value per pixel. Bright signs appear in white, while shaded surfaces appear in darker gray.'],
 ['R','Surface','R','Estimate the reflectance','R-Net uses the same projected input as L-Net. It estimates the RGB appearance of surfaces with less dependence on the lighting.'],
 ['E','Result','pair','Recombine the layers','Raise illumination to the power 0.20 and multiply by reflectance. The result keeps some shading while making the street easier to see.']
];
let phase=0,playing=!matchMedia('(prefers-reduced-motion:reduce)').matches,visible=false;
function selectPhase(i){
  phase=i;const [symbol,label,tag,title,body]=phases[i];
  const image=$('#step-image');
  image.src='assets/shinjuku-'+tag+'.webp';image.alt=title;
  text('#step-caption','Shinjuku, Tokyo · '+label);text('#step-title',title);text('#step-text',body);
  $$('#network button').forEach((b,k)=>press(b,k===i));
  text('#animate',playing?'Pause':'Play');
}
phases.forEach(([sym,label],i)=>{
  const b=document.createElement('button');b.className='node';
  b.innerHTML='<span>'+sym+'</span><b>'+label+'</b>';b.onclick=()=>{playing=false;selectPhase(i)};
  $('#network').append(b);
});
selectPhase(0);
on('#animate','click',()=>{playing=!playing;selectPhase(playing?(phase+1)%5:phase)});
new IntersectionObserver(list=>{visible=list[0].isIntersecting},{threshold:.25}).observe($('#network'));
setInterval(()=>{if(visible&&playing&&!document.hidden&&!document.querySelector('dialog[open]'))selectPhase((phase+1)%5)},4300);
text('#duration','00:31');

// Appearance is the only UI preference persisted by the site.
function updateTheme(){
  const light=document.documentElement.dataset.theme==='light';
  const label=light?'Switch to dark mode':'Switch to light mode';
  $('#theme').setAttribute('aria-label',label);
  $('#theme').title=label;
  $('meta[name="theme-color"]').content=light?'#fcfaf6':'#080d17';
}
updateTheme();
on('#theme','click',()=>{
  const mode=document.documentElement.dataset.theme==='light'?'dark':'light';
  document.documentElement.dataset.theme=mode;
  try{localStorage.setItem('pairlie-theme',mode)}catch{}
  updateTheme();
});

// The file preview embeds the six example layer pairs. The course archive
// also supplies an offline copy of the official checkpoint.
const offline=location.protocol==='file:'?new Promise(resolve=>{
  const s=document.createElement('script');s.onload=resolve;s.onerror=resolve;s.src='offline.js';document.head.append(s);
}):Promise.resolve();
const canvas=$('#out'),ctx=canvas.getContext('2d'),control=$('#gamma');
const checkpointURLs=[
  'https://raw.githubusercontent.com/zhenqifu/PairLIE/3fd5c1586aa5f8f0736382de36d5bf46a4e208c2/weights/PairLIE.pth',
  'https://cdn.jsdelivr.net/gh/zhenqifu/PairLIE@3fd5c1586aa5f8f0736382de36d5bf46a4e208c2/weights/PairLIE.pth'
];
const digest='e223ec9e66504550e69f65b631ce520be9b5c4e8e0aba882768d06af355b0631';
let data,job=0,scheduled=0,worker=null,modelPromise=null,fetchAbort=null,view='output',lastExample=labIndex;
async function verify(bytes){
  if(bytes.byteLength!==1377483)throw Error('Unexpected weight size');
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  const hex=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  if(hex!==digest)throw Error('Unexpected checkpoint');
  return bytes;
}
async function fetchModel(){
  await offline;
  if(window.PAIR_CHECKPOINT){
    return verify(Uint8Array.from(atob(window.PAIR_CHECKPOINT),x=>x.charCodeAt(0)).buffer);
  }
  for(const url of checkpointURLs){
    const controller=new AbortController();
    fetchAbort=controller;
    const timer=setTimeout(()=>controller.abort(),13000);
    try{
      const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal,cache:'force-cache'});
      if(r.ok)return await verify(await r.arrayBuffer());
    }catch{}finally{clearTimeout(timer)}
    if(fetchAbort!==controller)throw Error('Cancelled');
  }
  throw Error('Model unavailable');
}
async function pixels(src){
  const im=new Image();im.src=src;await im.decode();
  const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;
  const c2=c.getContext('2d');c2.drawImage(im,0,0);return c2.getImageData(0,0,c.width,c.height);
}
function setBusy(label='',canCancel=false,step=0){
  const busy=$('#busy');busy.hidden=!label;
  text('#busy span',label);
  $('#cancel-photo').hidden=!canCancel;
  $('#process-meter').hidden=!step;
  $('#process-meter').value=step;
  $('#save').disabled=!!label||!data;
  $('#lab').setAttribute('aria-busy',String(!!label));
  $('#lab .slider').disabled=!!label;
}
function nextJob(){
  if(worker){worker.terminate();worker=null}
  if(fetchAbort){fetchAbort.abort();fetchAbort=null;modelPromise=null}
  cancelAnimationFrame(scheduled);
  text('#photo-status','');$('#model-help').hidden=true;
  return ++job;
}
function showOriginal(name,src,w,h){
  const input=$('#raw');input.src=src;input.alt=name+' in low light';
  text('#lab-name',name);
  canvas.width=w;canvas.height=h;
  data.image=ctx.createImageData(w,h);
  view='output';markChoices();setBusy();
  $('#clear-photo').hidden=labIndex!==-1;
  split($('#lab'),43);paint();
}
async function loadLayers(i){
  const id=nextJob(),name=scenes[i][0];setBusy('Loading layers…');
  try{
    await offline;
    const urls=window.PAIR_MAPS?.[name]||['L','R'].map(k=>'assets/'+name+'-'+k+'.webp');
    const [light,refl]=await Promise.all(urls.map(pixels));
    if(id!==job)return;
    lastExample=labIndex=i;
    data={light:light.data,refl:refl.data};
    showOriginal(nameAt(i)+(i===0?' · AI-generated':''),'assets/'+name+'-low.webp',light.width,light.height);
  }catch(e){if(id===job){setBusy();text('#photo-status','Could not load the sample. Try another scene.')}}
}
function paint(){
  const g=Number(control.value);
  text('#gamma-out',g.toFixed(2));text('#out-tag',view==='L'?'Illumination':view==='R'?'Reflectance':'γ = '+g.toFixed(2));
  $$('#presets button').forEach(b=>press(b,Number(b.dataset.g)===g));
  $$('#view-layer button').forEach(b=>press(b,b.dataset.view===view));
  text('#save span',view==='output'?'Save image':view==='L'?'Save light map':'Save reflectance');
  text('#gamma-tip',view==='L'?'The light map is shared by all three color channels.':view==='R'?'Estimated surface colors before relighting.':g===0?'Only reflectance remains when γ is zero.':g===1?'The two layers now reconstruct the projected frame.':g===.14?'The paper uses 0.14 for very dark LOL images.':g===.2?'The authors’ general setting for night scenes.':g<.20?'Lower values lift shadows and reduce shading.':'Higher values leave more of the scene in shadow.');
  if(!data)return;
  const {light,refl,image,L,R}=data,p=image.data;
  const lut=L?null:Float32Array.from({length:256},(_,v)=>Math.pow(v/255,g));
  for(let k=0,j=0;k<p.length;k+=4,j++){
    const l=L?L[j]:light[k]/255;
    if(view==='L')p[k]=p[k+1]=p[k+2]=l*255;
    else if(L){
      const v=view==='R'?255:Math.pow(l,g)*255;
      for(let c=0;c<3;c++)p[k+c]=Math.floor(v*R[3*j+c]);
    }else{
      const v=view==='R'?1:lut[light[k]];
      p[k]=v*refl[k];p[k+1]=v*refl[k+1];p[k+2]=v*refl[k+2];
    }
    p[k+3]=255;
  }
  ctx.putImageData(image,0,0);
}
control.oninput=()=>{view='output';cancelAnimationFrame(scheduled);scheduled=requestAnimationFrame(paint)};
$$('#presets button').forEach(b=>b.onclick=()=>{control.value=b.dataset.g;view='output';paint()});
$$('#view-layer button').forEach(b=>b.onclick=()=>{view=b.dataset.view;paint()});
on('#save','click',()=>{
  paint();
  const name='PairLIE-'+(labIndex===-1?'photo':scenes[labIndex][0])+'-'+(view==='output'?Number(control.value).toFixed(2):view)+'.png';
  canvas.toBlob(blob=>{
    if(!blob)return;
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;
    a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),8000);
  });
});

// Decode locally, orient via the browser, and build an image-sized worker job.
// The worker never receives the file name or any EXIF metadata.
async function openPhoto(file){
  if(!file)return;
  const id=nextJob();
  let failure='Choose a readable JPEG, PNG, WebP or AVIF photo.';
  const fail=()=>{
    if(id!==job)return;
    if(worker){worker.terminate();worker=null}
    setBusy();text('#photo-status',failure);
  };
  setBusy('Reading your photo…',true);
  try{
    if(file.type&& !['image/jpeg','image/png','image/webp','image/avif'].includes(file.type))throw Error();
    if(!file.size||file.size>48*1024*1024){failure='Choose an image smaller than 48 MB.';throw Error()}
    const im=new Image(),url=URL.createObjectURL(file);
    try{im.src=url;await im.decode()}finally{URL.revokeObjectURL(url)}
    if(id!==job)return;
    if(Math.min(im.naturalWidth,im.naturalHeight)<2)throw Error();
    const factor=Math.min(1,640/Math.max(im.naturalWidth,im.naturalHeight),Math.sqrt(250000/(im.naturalWidth*im.naturalHeight)));
    const width=Math.max(2,Math.floor(im.naturalWidth*factor)),height=Math.max(2,Math.floor(im.naturalHeight*factor));
    const frame=document.createElement('canvas');frame.width=width;frame.height=height;
    const context=frame.getContext('2d');context.fillStyle='black';context.fillRect(0,0,width,height);
    context.imageSmoothingQuality='high';context.drawImage(im,0,0,width,height);
    const rgba=context.getImageData(0,0,width,height).data;
    if(typeof WebAssembly==='undefined'||!window.Worker||!window.crypto?.subtle||!window.PAIR_WORKER){
      failure='Open this demo in a current browser with WebAssembly and secure local processing enabled.';throw Error();
    }
    setBusy('Preparing the PairLIE model…',true);
    let weights;
    try{
      modelPromise??=fetchModel();
      weights=await modelPromise;
      if(id!==job)return;
      fetchAbort=null;
    }catch(e){
      if(id!==job)return;
      fetchAbort=null;modelPromise=null;$('#model-help').hidden=false;
      failure='Could not download the model. Load the official weights below, then reopen your photo.';throw e;
    }
    failure='Processing failed. Try a smaller image in a browser with WebAssembly SIMD.';
    const workerURL=URL.createObjectURL(new Blob([window.PAIR_WORKER],{type:'text/javascript'}));
    try{worker=new Worker(workerURL)}finally{URL.revokeObjectURL(workerURL)}
    setBusy('Projecting the input…',true,1);
    worker.onerror=fail;
    worker.onmessage=({data:msg})=>{
      if(id!==job)return;
      if(msg.error){fail();return}
      if(msg.step){setBusy(msg.step<5?'Projecting the input…':msg.step<10?'Estimating light…':'Estimating reflectance…',true,msg.step);return}
      worker.terminate();worker=null;
      labIndex=-1;data={L:msg.L,R:msg.R};
      showOriginal('Your photo',frame.toDataURL(),width,height);
      text('#photo-status','PairLIE · '+width+' × '+height+' px · Processed locally');
    };
    worker.postMessage({rgba,width,height,weights},[rgba.buffer]);
  }catch{fail()}
}
on('#cancel-photo','click',()=>{nextJob();setBusy()});
on('#pick-photo','click',()=>$('#file').click());
on('#file','change',e=>{const f=e.target.files[0];e.target.value='';openPhoto(f)});
on('#pick-model','click',()=>$('#model-file').click());
on('#model-file','change',async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{
    if(f.size!==1377483)throw Error();
    const weights=await verify(await f.arrayBuffer());
    modelPromise=Promise.resolve(weights);$('#model-help').hidden=true;
    text('#photo-status','Weights verified. Open your photo again.');
  }catch{text('#photo-status','Select the original PairLIE.pth linked below.')}
});
on('#clear-photo','click',()=>{
  data=null;labIndex=lastExample;
  $('#raw').src='assets/'+scenes[lastExample][0]+'-low.webp';canvas.width=canvas.width;
  $('#clear-photo').hidden=true;text('#lab-name',nameAt(lastExample));loadLayers(lastExample);
});
const drop=$('#studio .playground'),hint=$('.drop-message');
drop.ondragover=e=>{e.preventDefault();hint.hidden=false;e.dataTransfer.dropEffect='copy'};
drop.ondragleave=e=>{if(!drop.contains(e.relatedTarget))hint.hidden=true};
drop.ondrop=e=>{e.preventDefault();hint.hidden=true;openPhoto(e.dataTransfer.files[0])};
loadLayers(labIndex);
on('#inspect-failure','click',()=>{control.value='.2';loadLayers(2);location.hash='studio'});

// Empirical gamma sweep. Each point corresponds to a measured run.
const results=window.PAIR_RESULTS, sample=$('#sample'), scale=$('#scale'), svg=$('#curve');
results.samples.forEach(({id},i)=>sample.add(new Option('Image '+id,i)));
function render(){
  const data=results.samples[+sample.value]||results, scores=data[metric],idx=+scale.value,gs=results.gammas;
  const best=scores.indexOf(Math.max(...scores)),ps=metric==='psnr_db';
  const fmt=x=>x.toFixed(ps?2:4),unit=ps?' dB':'';
  const W=Math.max(254,svg.clientWidth),H=W<450?208:250;
  const lo=Math.min(...scores),hi=Math.max(...scores),span=hi-lo||1;
  const x=i=>39+gs[i]*(W-60),y=v=>H-36-(v-lo)/span*(H-60);
  svg.setAttribute('viewBox','0 0 '+W+' '+H);
  svg.setAttribute('aria-label',(ps?'PSNR':'SSIM')+' by gamma. Best at '+gs[best]+', '+fmt(scores[best])+unit);
  const line=(x1,y1,x2,y2,c)=>'<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+c+'"/>';
  const label=(x,y,s,a='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+a+'" fill="#b4c4d9" font-size="11">'+s+'</text>';
  let markup='';
  for(let i=0;i<=4;i++){const v=lo+span*i/4;markup+=line(39,y(v),W-21,y(v),'#ffffff23')+label(32,y(v)+4,v.toFixed(ps?1:2),'end')}
  gs.forEach((g,k)=>{if([0,4,6,8,9].includes(k))markup+=label(x(k),H-10,g.toFixed(1))});
  markup+=line(x(idx),10,x(idx),H-36,'#ffc17588');
  markup+='<polyline fill="none" stroke="#f4ba75" stroke-width="2.3" points="'+scores.map((v,i)=>x(i)+','+y(v)).join(' ')+'"/>';
  scores.forEach((v,i)=>{markup+='<circle cx="'+x(i)+'" cy="'+y(v)+'" r="'+(i===idx?6:3.5)+'" fill="'+(i===idx?'#fff':'#ffc175')+'" stroke="#152133" stroke-width="1.5"><title>γ '+gs[i]+' · '+fmt(v)+unit+'</title></circle>'});
  svg.innerHTML=markup;
  text('#score',fmt(scores[idx])+unit);
  text('#chosen','γ = '+gs[idx].toFixed(2));
  text('#metric-title',(data.id?'Image '+data.id:'Mean')+' · '+(ps?'PSNR':'SSIM'));
  text('#finding',idx===best?'This setting gives the highest score among the ten tested exponents.':'The highest measured score is '+fmt(scores[best])+unit+' at γ = '+gs[best].toFixed(2)+'.');
  $('#baselines').innerHTML=[['Input',data.input[metric]],['Square root',data.sqrt[metric]],['PairLIE · 0.14',scores[3]],['PairLIE · 0.20',scores[4]]].map(([name,v])=>'<div><span>'+name+'</span><strong>'+fmt(v)+'</strong></div>').join('');
}
$$('#metric button').forEach(b=>b.onclick=()=>{metric=b.dataset.key;$$('#metric button').forEach(o=>press(o,b===o));render()});
scale.oninput=sample.onchange=render;
svg.onclick=e=>{
 const r=svg.getBoundingClientRect(),v=(e.clientX-r.left-39)/(r.width-60);
 scale.value=results.gammas.reduce((idx,g,i)=>Math.abs(g-v)<Math.abs(results.gammas[idx]-v)?i:idx,0);
 render();
};
new ResizeObserver(render).observe(svg);render();
