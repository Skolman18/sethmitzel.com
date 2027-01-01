// The big files the first picture needs. They are asked for as soon as the program runs, and the parts that use them find them in the
// browser's own store a few seconds later. An address here has to match the one that part uses, ?v= included, or it is fetched twice:
// start.test.mjs checks that
export const DATA=['people/people.bin?v=64','models.bin?v=64','people/hero.bin?v=64','pilot05.bin?v=1','people/moves.bin?v=1'];
export const PICS=['boulders_c.webp?v=1','boulders_n.webp?v=1',...['noise','road-stone','shore-gravel_c','shore-gravel_n','shore-sand_c','shore-sand_n','sand03-Diffuse','sand03-nor_gl','sand03-Rough',
 ...['grass','conc','stone','siding','cedar','brick','shingle','bark','cotbark','walk','asph','cotfloor'].flatMap(n=>[n+'_c',n+'_n']),'leaf2_c'].map(n=>'tex/'+n+'.webp'),
 ...['p0','p1','p2','p3','p4','p5','hero'].flatMap(n=>['people/'+n+'.webp?v=64','people/'+n+'_n.webp?v=64'])];
// only for computers that draw real depth
export const DEEP=['conc','grass','stone','cedar','brick','shingle','walk','road-stone','siding','cotbark'].map(n=>'tex/'+n+'_h.webp');
const held=[];
export const prime=(base='real/')=>{if(typeof Image==='undefined')return;const phone=matchMedia('(max-width:760px)').matches;
 for(const f of DATA)fetch(base+f).then(r=>r.ok&&r.arrayBuffer()).catch(()=>{});
 for(const f of phone?PICS:[...PICS,...DEEP]){const i=new Image();i.decoding='async';i.src=base+f;held.push(i)}
 setTimeout(()=>{held.length=0},3e4)};
