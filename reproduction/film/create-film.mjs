/**
 * PairLIE comparison film. Node 18+ and FFmpeg with libx264 and drawtext.
 * From this directory run: node create-film.mjs --ffmpeg /path/to/ffmpeg
 * All visual data comes from the gallery assets. No network access is needed.
 */
import {spawn, spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {existsSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const arg = (name, fallback) => {
  const i = process.argv.indexOf('--' + name);
  return i === -1 ? fallback : process.argv[i + 1];
};
const ffmpeg = arg('ffmpeg', 'ffmpeg');
const assets = resolve(arg('assets',fileURLToPath(new URL('../../dist/assets/',import.meta.url))));
const outPath = resolve(arg('out',join(assets,'showcase.mp4')));
const font = (weight, windows, mac, linux) => {
  const path = arg(weight, [
    'C:/Windows/Fonts/'+windows+'.ttf',
    '/System/Library/Fonts/Supplemental/'+mac+'.ttf',
    '/usr/share/fonts/truetype/dejavu/'+linux+'.ttf',
  ].find(p=>existsSync(p)));
  if (!path || !existsSync(path)) throw new Error('Provide a valid --'+weight+' font file.');
  return resolve(path).replaceAll('\\','/').replace(':','\\:');
};
const regular = font('regular','segoeui','Arial','DejaVuSans');
const bold = font('bold','segoeuib','Arial Bold','DejaVuSans-Bold');
const semibold = font('medium','seguisb','Arial Bold','DejaVuSans-Bold');
const W=1600, H=900, fps=30, row=W*3, bytes=row*H;
const paper=[247,250,255], gold=[255,194,113], silver=[190,206,228];
const midnight=[6,14,29];
const clamp = v => Math.min(1, Math.max(0, v));
const ease = t => 0.5-0.5*Math.cos(Math.PI*clamp(t));
const sceneFrames = 168, scienceFrames = 258, total = sceneFrames*4+scienceFrames;
const scenes = [
  ['fuji', 'Mount Fuji', 'AI-generated scene'],
  ['shinjuku', 'Shinjuku, Tokyo', 'Photo by Marek Okon'],
  ['aurora', 'Northern lights, Iceland', 'Photo by Alexandros Giannakakis'],
  ['canals', 'Amsterdam', 'Photo by Ari Dinar']
];
function decode(inputs, filter, fmt='rgb24') {
  const result = spawnSync(ffmpeg,['-hide_banner','-loglevel','error',...inputs,'-vf',filter,
    '-frames:v','1','-pix_fmt',fmt,'-f','rawvideo','pipe:1'],{maxBuffer:bytes+10000,windowsHide:true});
  if (result.status!==0) throw result.error || new Error(result.stderr.toString());
  return result.stdout;
}
function photo(key, type, w=W, h=H) {
  const src = join(assets,key+'-'+type+'.webp');
  const rgb = decode(['-i',src], 'scale='+w+':'+h+
    ':force_original_aspect_ratio=increase:flags=lanczos,crop='+w+':'+h+',setsar=1');
  if (rgb.length!==w*h*3) throw new Error('Bad frame size: '+src);
  return rgb;
}

// Rasterize type once. Masks are aligned on typographic baselines. Bounds
// are taken from the glyphs, so the same layout works with substitute fonts.
function textMask(text, size, face=semibold) {
  const width=W, height=152, baseline=104;
  const filter = 'drawtext=fontfile=\''+face+'\':text=\''+text+'\':fontsize='+size+
    ':fontcolor=white:x=16:y='+baseline+'-ascent';
  const mask=decode(['-f','lavfi','-i','color=c=black:s='+width+'x'+height+':d=1'],filter,'gray');
  const dots=[];
  let left=width, right=0;
  for (let i=0; i<mask.length; i++) if (mask[i]) {
    const x=i%width, y=Math.floor(i/width);
    left=Math.min(left,x); right=Math.max(right,x);
    dots.push(((y-baseline)*W+x)*3,mask[i]/255);
  }
  if(!dots.length) throw new Error('Empty glyph mask: '+text);
  const ink = Float64Array.from(dots);
  const draw = (frame,x,y,color=paper,opacity=1) => {
    const start=(y*W+x-left)*3;
    if (opacity<=0) return;
    for (let i=0; i<ink.length; i+=2) {
      const alpha=ink[i+1]*opacity;
      const k=start+ink[i];
      for(let c=0; c<3; c++) frame[k+c]=Math.round(frame[k+c]*(1-alpha)+color[c]*alpha);
    }
  };
  draw.width=right-left+1;
  return draw;
}
function paste(out,pixels,x,y,w,h) {
  for(let j=0;j<h;j++) pixels.copy(out,(j+y)*row+x*3,j*w*3,(j+1)*w*3);
}
function mix(a,b,f) {
  if (f<=0) return a;
  if (f>=1) return b;
  const dst=Buffer.allocUnsafe(a.length);
  for (let i=0;i<dst.length;i++) dst[i]=Math.round(a[i]*(1-f)+b[i]*f);
  return dst;
}
const dark=Buffer.alloc(bytes,Buffer.from(midnight));
const inputTitle=textMask('Low light',40,bold);
const resultTitle=textMask('PairLIE',40,bold);
const gammaTitle=textMask('γ = 0.20',36,semibold);

// Use the same soft, local caption backing on both halves. Neither image
// receives a color grade, synthetic exposure curve or generated detail.
function captionBacking(frame) {
  for (let y=0;y<H;y++) {
    const top=clamp(1-y/192)**1.65;
    const bottom=ease((y-594)/318);
    if(!top && !bottom) continue;
    for(let x=0;x<W;x++) {
      const edge=Math.min(x,W-1-x);
      const a=0.92*top*(1-ease((edge-323)/369))+
              0.89*bottom*(1-ease((x-575)/619));
      if (!a) continue;
      for(let c=0;c<3;c++) {
        const p=y*row+x*3+c;
        frame[p]=Math.round(frame[p]*(1-a)+midnight[c]*a);
      }
    }
  }
}
function comparison([key,location,credit]) {
  const low=photo(key,'low'), high=photo(key,'pair');
  const title=textMask(location,63,bold);
  const byline=textMask(credit,33,semibold);
  const margin=66;
  for (const pixels of [low,high]) captionBacking(pixels);
  return n=>{
    const t=n/fps;
    // A centered pause gives a registered view of both sides for comparison.
    const edge=Math.round(W*(1-0.5*ease((t-0.79)/1.46)-0.5*ease((t-2.98)/1.46)));
    const img=Buffer.from(low);
    if (edge<W) {
      for (let y=0;y<H;y++) {
        const off=y*row+edge*3;
        high.copy(img,off,off,(y+1)*row);
        if (edge<2 || edge>W-3) continue;
        const opacity=0.96*clamp(Math.min(edge,W-edge)/54)*ease(y/112)*ease((H-y-86)/176);
        for(let dx=-2;dx<=2;dx++) for(let c=0;c<3;c++) {
          const k=off+dx*3+c, outer=Math.abs(dx)===2;
          const blend=outer?opacity*.25:opacity;
          img[k]=Math.round(img[k]*(1-blend)+(outer?midnight[c]:paper[c])*blend);
        }
      }
    }
    const outOpacity=ease((W-edge-327)/110);
    inputTitle(img,margin,88,paper,ease((edge-margin-inputTitle.width)/105));
    resultTitle(img,W-margin-gammaTitle.width-32-resultTitle.width,88,paper,outOpacity);
    gammaTitle(img,W-margin-gammaTitle.width,88,gold,outOpacity);
    title(img,margin,774);
    byline(img,margin+1,832,gold);
    return img;
  };
}

// Actual saved model branches are shown on the left. As gamma changes, the
// right-hand panel is recomputed from the exported L and R, pixel by pixel.
function explanation() {
  const bg=Buffer.from(dark);
  const x1=64, x2=580, y1=199, y2=579;
  const w1=470, h1=264, w2=956, h2=538;
  const light=photo('fuji','L',w2,h2), reflectance=photo('fuji','R',w2,h2);
  const final=photo('fuji','pair',w2,h2);
  const smallL=photo('fuji','L',w1,h1), smallR=photo('fuji','R',w1,h1);
  const header=textMask('Light and reflectance',55,bold);
  const credit=textMask('Mount Fuji, AI-generated',31,semibold);
  header(bg,x1,87);
  credit(bg,W-64-credit.width,83,silver);
  const panel=(x,y,letter,description)=>{
    textMask(letter,40,bold)(bg,x,y-24,gold);
    textMask(description,38,semibold)(bg,x+50,y-24);
  };
  panel(x1,y1,'L','Illumination');
  panel(x1,y2,'R','Reflectance');
  panel(x2,y1,'I','Reconstruction');
  paste(bg,smallL,x1,y1,w1,h1);
  paste(bg,smallR,x1,y2,w1,h1);

  const eq=textMask('I = L',50,bold), power=textMask('γ',31,bold), tail=textMask('× R',50,bold);
  eq(bg,x2,826,gold);
  power(bg,x2+eq.width+3,788,gold);
  tail(bg,x2+eq.width+power.width+23,826,gold);
  const note=textMask('Lower γ brightens shadows.',39,semibold);
  note(bg,W-64-note.width,824);
  const symbol=textMask('γ =',40,bold), point=textMask('.',40,bold);
  const digits=Array.from({length:10},(_,i)=>textMask(String(i),40,bold));
  const sw=Math.max(...digits.map(d=>d.width))+3;
  const numLeft=W-64-3*sw-12;
  symbol(bg,numLeft-symbol.width-14,y1-24,gold);
  point(bg,numLeft+sw+1,y1-24,gold);
  function number(img, v) {
    const chars=Math.round(v*100).toString().padStart(3,'0');
    for (let i=0;i<3;i++) {
      const digit=digits[Number(chars[i])];
      digit(img,numLeft+sw*i+(i?12:0)+Math.round((sw-digit.width)/2),y1-24,gold);
    }
  }
  const result=Buffer.allocUnsafe(w2*h2*3), lut=new Float64Array(256);
  return n=>{
    const t=n/fps;
    const gamma=1-0.8*ease((t-1.66)/4.66);
    const img=Buffer.from(bg);
    for(let k=0;k<256;k++) lut[k]=(k/255)**gamma;
    for(let i=0;i<result.length;i+=3) {
      const g=lut[light[i]];
      for(let c=0;c<3;c++) result[i+c]=Math.floor(g*reflectance[i+c]);
    }
    // At the nominal exponent use the full-precision PyTorch result. Gallery
    // components are 8-bit, so this may recover quantized dark detail.
    const output=mix(result,final,ease((t-6.32)/0.3));
    paste(img,output,x2,y1,w2,h2);
    number(img,gamma);
    return img;
  };
}

const encoder=spawn(ffmpeg,[
  '-y','-hide_banner','-loglevel','error','-f','rawvideo','-pixel_format','rgb24',
  '-video_size',W+'x'+H,'-framerate',String(fps),'-i','pipe:0','-an',
  '-vf','scale=out_color_matrix=bt709,format=yuv420p',
  '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
  '-c:v','libx264','-threads','5','-preset','veryfast','-crf','16','-maxrate','4400k',
  '-bufsize','7500k','-movflags','+faststart','-metadata','title=PairLIE | Light and reflectance',
  '-metadata','comment=Pretrained PairLIE inference. Synthetic Mount Fuji and three photographs.',outPath,
],{stdio:['pipe','ignore','inherit'],windowsHide:true});
const finished=once(encoder,'close');
let frames=0;
async function segment(label,length,draw) {
  console.log('Rendering '+label+' at '+(frames/fps).toFixed(1)+' s');
  for(let n=0;n<length;n++) {
    const frame=draw(n);
    const fadeIn=(n<8 && frames>=8)?ease(n/8):1;
    const fadeOut=(frames-n+length<total && n>=length-9)?ease((length-1-n)/9):1;
    const pixels=mix(dark,frame,Math.min(fadeIn,fadeOut));
    if (!encoder.stdin.write(pixels)) await once(encoder.stdin,'drain');
    frames++;
  }
}
try {
  for(const scene of scenes) {
    await segment(scene[1],sceneFrames,comparison(scene));
    if (scene[0]==='fuji') await segment('Illumination sweep',scienceFrames,explanation());
  }
} finally {
  encoder.stdin.end();
}
if ((await finished)[0]!==0 || frames!==total) throw new Error('Encoding failed');
console.log(frames+' frames, '+(frames/fps).toFixed(1)+' s: '+outPath);
