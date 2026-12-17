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

// Live reconstruction. Only a local file preview needs the embedded copy.
const offline=location.protocol==='file:'?new Promise((resolve,reject)=>{
  const s=document.createElement('script');s.onload=resolve;s.onerror=reject;s.src='offline.js';document.head.append(s);
}):Promise.resolve();
const canvas=$('#out'),ctx=canvas.getContext('2d'),control=$('#gamma');
let data,job=0,scheduled=0;
async function pixels(src){
  const im=new Image();im.src=src;await im.decode();
  const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;
  const c2=c.getContext('2d');c2.drawImage(im,0,0);return c2.getImageData(0,0,c.width,c.height);
}
async function loadLayers(i){
  const id=++job;
  labIndex=i;markChoices();
  $('#busy').hidden=false;$('#save').disabled=true;
  const name=scenes[i][0];
  try{
    await offline;
    const urls=window.PAIR_MAPS?.[name]||['L','R'].map(k=>'assets/'+name+'-'+k+'.webp');
    const [light,refl]=await Promise.all(urls.map(pixels));
    if(id!==job)return;
    const input=$('#raw');input.src='assets/'+name+'-low.webp';input.alt=nameAt(i)+' in low light';
    text('#lab-name',nameAt(i)+(i===0?' · AI-generated':''));
    canvas.width=light.width;canvas.height=light.height;
    data={light:light.data,refl:refl.data,image:ctx.createImageData(light.width,light.height)};
    $('#busy').hidden=true;$('#save').disabled=false;
    split($('#lab'),43);paint();
  }catch(e){if(id===job)text('#busy span','Could not load the layers. Try another scene.');console.error(e)}
}
function paint(){
  const g=Number(control.value);
  text('#gamma-out',g.toFixed(2));text('#out-tag','γ = '+g.toFixed(2));
  $$('#presets button').forEach(b=>press(b,Number(b.dataset.g)===g));
  text('#gamma-tip',g===0?'Reflectance alone. The lighting contribution is now uniform.':g===1?'At γ = 1, the two layers reconstruct the filtered frame.':g===.14?'The authors use 0.14 on the very dark LOL test images.':g===.2?'The general setting used in the six gallery examples.':g<.20?'Lower values lift dark regions more and reduce the effect of shading.':'Higher values keep more of the estimated illumination and leave deeper shadows.');
  if(!data)return;
  const {light,refl,image}=data,p=image.data,lut=Float32Array.from({length:256},(_,v)=>Math.pow(v/255,g));
  for(let k=0;k<p.length;k+=4){
    const v=lut[light[k]];p[k]=v*refl[k];p[k+1]=v*refl[k+1];p[k+2]=v*refl[k+2];p[k+3]=255;
  }
  ctx.putImageData(image,0,0);
}
control.oninput=()=>{cancelAnimationFrame(scheduled);scheduled=requestAnimationFrame(paint)};
$$('#presets button').forEach(b=>b.onclick=()=>{control.value=b.dataset.g;paint()});
on('#save','click',()=>canvas.toBlob(blob=>{
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;
  a.download='PairLIE-'+scenes[labIndex][0]+'-'+Number(control.value).toFixed(2)+'.png';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),8000);
}));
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
