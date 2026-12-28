import * as T from 'three';
import {LITE} from './lite.js';
// Pictures that must not be missing. A slow or filtered network drops one now and then, and three.js then draws black for good.
// Each is asked for again, a different way the last times. big: the most dots across a light computer keeps
const wait=ms=>new Promise(f=>setTimeout(f,ms));
export const fetchPic=async(url,big=1024)=>{let e0;for(let n=0;n<6;n++){try{const u=n?url+(url.includes('?')?'&':'?')+'try='+n:url;let im;
  if(n%2){const r=await fetch(u);if(!r.ok)throw Error(r.status+' '+url);im=await createImageBitmap(await r.blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none'})}else{im=new Image();im.src=u;await im.decode()}
  if(LITE.on&&Math.max(im.width,im.height)>big||n%2){const k=LITE.on?Math.min(1,big/Math.max(im.width,im.height)):1,c=document.createElement('canvas');c.width=im.width*k;c.height=im.height*k;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(im,0,0,c.width,c.height);return c}return im}catch(e){e0=e;await wait(400*2**n)}}throw e0};
// a texture that shows a stand-in picture until the real one is there
export const steady=(url,stand,set)=>{const t=new T.Texture(stand);set(t);t.needsUpdate=true;fetchPic(url).then(im=>{t.dispose();t.image=im;t.needsUpdate=true},e=>console.warn('picture',url,e));return t};
