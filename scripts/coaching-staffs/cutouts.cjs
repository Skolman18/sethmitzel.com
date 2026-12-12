// Run after portraits.py. Only single-person portraits become public files.
const fs = require('node:fs'), crypto = require('node:crypto');
const sharp = require('sharp'), ort = require('onnxruntime-node');
const dir = '.portrait-work/', manifest='photos/portraits.json';
const digest = bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const read = p=>JSON.parse(fs.readFileSync(p));
const options={intraOpNumThreads:1,logSeverityLevel:3};
let face, segment;

async function infer(session, image, h, mean, scale) {
  const rgb=await image.clone().removeAlpha().resize(320,h,{fit:'fill'}).raw().toBuffer();
  const area=320*h, data=new Float32Array(3*area);
  for(let c=0;c<3;c++) for(let i=0;i<area;i++)
    data[c*area+i]=(rgb[3*i+c]/255-mean[c])/scale[c];
  return session.run({[session.inputNames[0]]:new ort.Tensor('float32',data,[1,3,h,320])});
}
async function locate(image){
  const {scores,boxes}=await infer(face,image,240,[.498,.498,.498],[.502,.502,.502]);
  const found=[];
  for(let i=1;i<scores.data.length;i+=2){
    if(scores.data[i]<.8)continue;
    const [l,t,r,b]=boxes.data.slice((i-1)*2,(i+1)*2);
    const x=(l+r)/2,y=(t+b)/2;
    if(found.every(f=>Math.abs(f.x-x)>(r-l)*.45||Math.abs(f.y-y)>(b-t)*.45))
      found.push({x,y,w:r-l,h:b-t});
  }
  if(found.length!==1||found[0].h<.135)throw Error('ambiguous portrait');
  return found[0];
}
function transparent(data) {
  let clear=0,solid=0;
  for(let i=3;i<data.length;i+=4){
    if(data[i]<16)clear++;
    if(data[i]>220)solid++;
  }
  return clear>data.length*.022 && solid>data.length*.025;
}
async function png(bytes, legacy=false){
  const meta=await sharp(bytes,{limitInputPixels:24000000}).metadata();
  if(!['jpeg','webp','png','avif','heif'].includes(meta.format)||Math.min(meta.width,meta.height)<75)throw Error('not a portrait');
  const normalized=await sharp(bytes).rotate().toColourspace('srgb').ensureAlpha().resize(900,900,{fit:'inside',withoutEnlargement:true}).raw().toBuffer({resolveWithObject:true});
  const {width,height}=normalized.info;
  const img=sharp(normalized.data,{raw:{width,height,channels:4}});
  const originalAlpha=transparent(normalized.data);
  if(!legacy||!originalAlpha){
    const f=await locate(img);
    const size=Math.min(Math.max(f.h*height*1.97,f.w*width*2.25),width,height);
    const left=Math.max(0,Math.min(width-size,f.x*width-size*.5));
    const top=Math.max(0,Math.min(height-size,f.y*height-size*.44));
    img.extract({left:Math.round(left),top:Math.round(top),width:Math.floor(size),height:Math.floor(size)});
  }
  const raw=await img.resize(256,256,{fit:'contain',background:'#0000'}).ensureAlpha().raw().toBuffer();
  if(!originalAlpha){
    const input=sharp(raw,{raw:{width:256,height:256,channels:4}});
    const matte=(await infer(segment,input,320,[.485,.456,.406],[.229,.224,.225]))[segment.outputNames[0]].data;
    const alpha=Buffer.from(matte.map(v=>Math.round(255*Math.max(0,Math.min(1,(v-.12)/.76)))));
    const mask=await sharp(alpha,{raw:{width:320,height:320,channels:1}}).resize(256).greyscale().raw().toBuffer();
    for(let i=0;i<mask.length;i++)raw[4*i+3]=Math.min(raw[4*i+3],mask[i]);
  }
  if(!transparent(raw))throw Error('missing alpha');
  return sharp(raw,{raw:{width:256,height:256,channels:4}}).png({palette:true,effort:1,dither:.28}).toBuffer();
}

async function main(){
  face=await ort.InferenceSession.create(dir+'face.onnx',options);
  segment=await ort.InferenceSession.create(dir+'u2netp.onnx',options);
  const jobs=read(dir+'jobs.json'), index=fs.existsSync(manifest)?read(manifest):{};
  const out={}, report=[], seen=new Map(), banned=new Set();
  let batch,photos;
  fs.mkdirSync('photos/png',{recursive:true});
  // A school may serve identical placeholder bytes under different image URLs.
  for(const j of jobs){
    const file=dir+j.id;
    if(!fs.existsSync(file))continue;
    const hash=digest(fs.readFileSync(file));
    if(seen.has(hash)) banned.add(hash);
    seen.set(hash,true);
  }
  for(const j of jobs.sort((a,b)=>(a.legacy||'').localeCompare(b.legacy||''))){
    const old=index[j.key],file=dir+j.id;
    let result=old&&fs.existsSync(old.path)?old:null;
    try{
      let bytes,source,legacy=false;
      if(fs.existsSync(file)){
        bytes=fs.readFileSync(file);
        source=fs.readFileSync(file+'.txt','utf8');
        if(banned.has(digest(bytes)))bytes=null;
      }
      if(!bytes&&!result&&j.legacy){
        legacy=true;
        source=j.legacy.split('?')[0];
        if(/^coaching-photos-local\d+\.json$/.test(source)){
          if(batch!==source){photos=read(source).photos;batch=source}
          bytes=Buffer.from(photos[j.name].split(',')[1],'base64');
        }else if(/^photos\/[\w.-]+\.webp$/.test(source))bytes=fs.readFileSync(source);
      }
      if(bytes&&digest(bytes)!==result?.hash){
        const data=await png(bytes,legacy);
        const path='photos/png/'+j.id+'.png';
        fs.writeFileSync(path,data);
        result={path,hash:digest(bytes),source,page:j.page};
      }
    }catch(e){report.push([j.key,e.message])}
    if(result)out[j.key]=result;
  }
  const missing=jobs.filter(j=>!out[j.key]).map(j=>j.key);
  console.log(Object.keys(out).length,'PNGs,',missing.length,'pending. Examples:',report.slice(0,4));
  if(!Object.keys(out).length)throw Error('No usable photos');
  fs.writeFileSync(manifest,JSON.stringify(out,null,1)+'\n');
  fs.writeFileSync(dir+'report.json',JSON.stringify({missing,report},null,2));
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});

