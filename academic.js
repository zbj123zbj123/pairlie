'use strict';
(() => {
  const dialog=document.querySelector('#figure-view');
  const pane=dialog.querySelector('#figure-scroll');
  const picture=dialog.querySelector('#enlarged');
  const smaller=dialog.querySelector('#zoom-out'), larger=dialog.querySelector('#zoom-in');
  let zoom=1, aspect=1, start=null;
  function scale(value, reset=false){
    // Keep the point under the centre of the viewport stationary as we zoom.
    const x=(pane.scrollLeft+pane.clientWidth/2)/pane.scrollWidth;
    const y=(pane.scrollTop+pane.clientHeight/2)/pane.scrollHeight;
    zoom=Math.min(6,Math.max(1,value));
    const width=Math.min(pane.clientWidth-44,(pane.clientHeight-44)*aspect);
    picture.style.width=Math.round(width*zoom)+'px';
    picture.style.aspectRatio=String(aspect);
    pane.scrollLeft=reset?0:x*pane.scrollWidth-pane.clientWidth/2;
    pane.scrollTop=reset?0:y*pane.scrollHeight-pane.clientHeight/2;
    pane.classList.toggle('zoomed',zoom>1);
    smaller.disabled=zoom<=1;
    larger.disabled=zoom>=6;
  }
  for(const trigger of document.querySelectorAll('.open-figure,.zoom-link')){
    trigger.addEventListener('click',()=>{
      const fig=trigger.closest('figure');
      const source=fig.querySelector('img');
      dialog.querySelector('#figure-name').textContent=fig.id==='framework'?'PairLIE framework':'Network architecture';
      picture.src=source.src;
      picture.alt=source.alt;
      aspect=Number(source.getAttribute('width'))/Number(source.getAttribute('height'));
      dialog.showModal();
      scale(Math.max(1,Math.min(4,1030/pane.clientWidth)),true);
      pane.focus({preventScroll:true});
    });
  }
  smaller.onclick=()=>scale(zoom/1.5);
  larger.onclick=()=>scale(zoom*1.5);
  dialog.querySelector('#fit').onclick=()=>scale(1,true);
  window.addEventListener('resize',()=>{if(dialog.open)scale(zoom)});
  pane.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch'||zoom<=1||e.button!==0||e.target!==picture)return;
    start={x:e.clientX+pane.scrollLeft,y:e.clientY+pane.scrollTop};
    pane.setPointerCapture(e.pointerId);
    pane.classList.add('panning');
  });
  pane.addEventListener('pointermove',e=>{
    if(start){
      pane.scrollLeft=start.x-e.clientX;
      pane.scrollTop=start.y-e.clientY;
    }
  });
  pane.addEventListener('lostpointercapture',()=>{
    start=null;
    pane.classList.remove('panning');
  });
})();