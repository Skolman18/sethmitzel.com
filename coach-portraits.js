// One team-scoped lookup for Quick Build, exports and Staff Architect.
(() => {
  const counts=new Map(), packs=new Map(), cache=new Map();
  const json=path=>fetch(path,{cache:'no-cache'}).then(r=>r.ok?r.json():{}).catch(()=>({}));
  const sources=Promise.all([json('photos/portraits.json'),json('photos/manifest.json'),json('coaching-photos.json')]);
  function configure(data){
    counts.clear();
    for(const [n] of [...data.cfb.flatMap(t=>t.s),...data.former])counts.set(n,(counts.get(n)||0)+1);
  }
  const key=c=>(c.src==='nfl'?'NFL:'+c.team:c.team)+'|'+c.n;
  function pack(src){
    if(!packs.has(src)){
      const p=json(src);
      packs.set(src,p);
      p.then(m=>{
        if(!m.photos)packs.delete(src);
        while(packs.size>4)packs.delete(packs.keys().next().value);
      });
    }
    return packs.get(src);
  }
  async function load(id){
    const [current,legacy,cdn]=await sources;
    const n=id.slice(id.indexOf('|')+1), nfl=id.startsWith('NFL:');
    const source=current[id]?.path;
    const possible=[];
    if(/^photos\/png\/[a-z0-9]+\.png$/.test(source))possible.push(source);
    if(/^photos\/packs\/[a-f0-9]+\.json$/.test(source))possible.push(source);
    if(nfl && cdn.photos?.[n]?.startsWith('https://static.clubs.nfl.com/'))possible.push(cdn.photos[n]);
    const local=legacy.files?.[n], extra=legacy.extra?.includes(n);
    if(local&&(nfl?!extra:extra&&counts.get(n)===1))possible.push(local);
    for(const path of possible){
      try{
        let src=path;
        if(path.includes('.json')){
          const file=await pack(path);
          src=file.photos?.[path.startsWith('photos/')?id:n];
          if(!/^data:image\/(png|webp);base64,/.test(src))continue;
        }
        const image=new Image();
        image.src=src;
        await image.decode();
        if(src.startsWith('https:')||src.startsWith('data:image/png;')||src.endsWith('.png'))return src;
        // Keep transparency when reading older local WebP cutouts.
        const canvas=document.createElement('canvas');
        canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
        canvas.getContext('2d').drawImage(image,0,0);
        return canvas.toDataURL('image/png');
      }catch{/* Continue to a matching archived headshot if available. */}
    }
    return '';
  }
  function get(id){
    if(!cache.has(id)){
      if(cache.size>=150)cache.delete(cache.keys().next().value);
      cache.set(id,load(id));
    }
    return cache.get(id);
  }
  const observer=new IntersectionObserver(entries=>{
    for(const {isIntersecting,target} of entries)if(isIntersecting){
      observer.unobserve(target);
      target.show();
    }
  },{rootMargin:'120px'});
  customElements.define('coach-portrait',class extends HTMLElement {
    connectedCallback(){observer.observe(this)}
    disconnectedCallback(){observer.unobserve(this)}
    async show(){
      const src=await get(this.dataset.coach);
      if(!src||!this.isConnected)return;
      const img=new Image();
      img.alt='';img.className=this.dataset.style||'';
      img.onload=()=>{
        if(!this.isConnected)return;
        this.parentElement.classList.add('has-photo');
        this.replaceWith(img);
        img.dispatchEvent(new CustomEvent('portraitready',{bubbles:true}));
      };
      img.src=src;
    }
  });
  globalThis.CoachPortraits={configure,key,load:c=>get(key(c))};
})();
