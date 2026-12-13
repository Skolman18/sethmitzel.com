import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read = path=>readFileSync(new URL('../../'+path,import.meta.url));
const index=JSON.parse(read('photos/portraits.json'));

test('Reviewed portraits have a team key and a transparent PNG',()=>{
  const packs=new Map();
  for(const [key,{path}] of Object.entries(index)){
    assert.match(key,/^[^|]+\|.+$/);
    let data;
    if(path.endsWith('.json')){
      assert.match(path,/^photos\/packs\/[a-f0-9]+\.json$/);
      if(!packs.has(path))packs.set(path,JSON.parse(read(path)).photos);
      const uri=packs.get(path)[key];
      assert.match(uri,/^data:image\/png;base64,/,key);
      data=Buffer.from(uri.split(',')[1],'base64');
    }else data=read(path);
    assert.equal(data.subarray(0,8).toString('hex'),'89504e470d0a1a0a',key);
    assert.ok([4,6].includes(data[25])||data.includes(Buffer.from('tRNS')),key);
  }
});

test('Quick Build and Architect distinguish coaches with identical names',async()=>{
  const files={
    'photos/portraits.json':{'East Carolina Pirates|Ryan Smith':{path:'photos/png/abc.png'}},
    'photos/manifest.json':{extra:['Ryan Smith'],files:{'Ryan Smith':'photos/other.webp'}},
    'coaching-photos.json':{photos:{'Ryan Smith':'https://static.clubs.nfl.com/image/upload/dallas.png'}}
  };
  const ctx={IntersectionObserver:class{},HTMLElement:class{},customElements:{define(){}},
    Image:class{async decode(){}},fetch:async path=>({ok:true,json:async()=>files[path]})};
  vm.runInNewContext(read('coach-portraits.js').toString(),ctx);
  const {configure,load,key}=ctx.CoachPortraits;
  const n='Ryan Smith';
  configure({cfb:[{s:[[n]]},{s:[[n]]}],former:[]});
  const club={n,team:'DAL',src:'nfl'},school={n,team:'East Carolina Pirates',src:'cfb'};
  assert.equal(key(club),key({n,team:'NFL:DAL',src:'NFL'}));
  assert.equal(await load(club),files['coaching-photos.json'].photos[n]);
  assert.equal(await load(school),'photos/png/abc.png');
  assert.equal(await load({n,team:'FIU Panthers',src:'College'}),'');
});