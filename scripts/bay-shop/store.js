import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import lettering from './letters.json';

const navy='#102c57',cream='#e6decd',steel='#b7b9b7',ink='#191b1f';
const right=Math.PI/2;
function word(k,name,x,y,w,h,color){
 const [l,t,r,b,path]=lettering[name],s=Math.min(w/(r-l),h/(b-t));
 k.save(); k.translate(x,y); k.scale(s,s); k.translate(-(l+r)/2,-(t+b)/2);
 k.fillStyle=color;k.fill(new Path2D(path));k.restore();
}
export function refresh(k,w,h){
 word(k,'REFRESH',w*.214,h*.5,w*.41,h*.8,'white');
 word(k,'and',w*.5,h*.59,w*.128,h*.53,'white');
 word(k,'REFUEL',w*.785,h*.5,w*.41,h*.8,'white');
}
function menu(k,w,h){
 k.fillStyle='#f5f2e8';k.fillRect(0,0,w,h);
 k.fillStyle='#ffcd19';k.fillRect(0,0,w,h*.23);
 k.textAlign='left';k.fillStyle=navy;k.font='900 78px sans-serif';k.fillText('ON       RUN',38,h*.165);
 word(k,'the',245,h*.115,92,65,navy);
 k.font='bold 34px sans-serif';k.fillText('16 oz      20 oz      24 oz',525,h*.157);
 ['Fresh coffee','Cappuccino','Hot tea','Cold brew','Fountain pop'].forEach((v,i)=>{
  const y=h*(.34+i*.139); k.fillStyle=i%2?'#ebe9e3':'#fffef9';k.fillRect(0,y-41,w,72);
  k.fillStyle=navy;k.font='bold 39px sans-serif'; k.fillText(v,38,y);
  const prices=[[139,159,179],[139,159,179],[139,159,179],[249,289,319],[99,109,119]][i];
  prices.forEach((p,j)=>k.fillText('$'+(p/100).toFixed(2),520+j*166,y));
 });
}
// One repeated, beveled tile surface with a separate grout roughness map.
function tile(G,x,z,w,h,picket){
 const maps=['color','height','rough'].map(kind=>{
  const c=document.createElement('canvas');c.width=c.height=512;
  const k=c.getContext('2d');k.fillStyle=kind==='color'?'#979792':kind==='height'?'#333':'#fff';k.fillRect(0,0,512,512);
  for(let i=-1;i<=4;i++)for(let j=-1;j<=4;j++){
   const u=i*128,v=j*128+(picket&&i%2?64:0);
   const g=k.createLinearGradient(u,v,u+128,v+128);
   g.addColorStop(0,picket?'#fffcf3':'#234677');g.addColorStop(1,picket?'#e8e4d8':'#102754');
   k.fillStyle=kind==='color'?g:kind==='height'?'#ddd':'#434343';
   k.beginPath();
   for(const [a,b] of picket?[[64,2],[126,15],[126,113],[64,126],[2,113],[2,15]]:[[1,2],[127,2],[127,126],[1,126]])k.lineTo(u+a,v+b);
   k.closePath();k.fill();k.lineWidth=2;k.strokeStyle=kind==='color'?'#ffffff44':'#888';k.stroke();
  }
  const map=new T.CanvasTexture(c);map.wrapS=map.wrapT=T.RepeatWrapping;
  map.repeat.set(w/(picket?.5:1.22),h/(picket?1.42:.61));map.anisotropy=8;
  if(kind==='color')map.colorSpace=T.SRGBColorSpace;
  return map;
 });
 const [map,bumpMap,roughnessMap]=maps;
 const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map,bumpMap,bumpScale:.016,roughnessMap,roughness:.68,envMapIntensity:1.35}));
 panel.rotation.y=right;panel.position.set(x,h/2,z);panel.receiveShadow=true;G.add(panel);
}

export function remodel({G,H,box,cyl,block,sign,add,skin}){
 const panel=(x,y,z,w,h,d,c,r=.04)=>{
  const g=new RoundedBoxGeometry(w,h,d,3,r).translate(x,y,z);
  const a=new Float32Array(g.attributes.position.count*3),t=new T.Color(c);
  for(let i=0;i<a.length;i+=3)t.toArray(a,i);
  g.setAttribute('color',new T.BufferAttribute(a,3));add('vc',g);
 };
 for(const [z,label,light] of [[1.3,'Fill',false],[5.1,'Chill',true]]){
  tile(G,-13.332,z,3.8,H,light);
  sign((k,w,h)=>word(k,label,w/2,h/2,w*.93,h*.98,light?navy:'#fff'),-13.309,3.18,z,2.5,.88,{ry:right,g:light?.22:1.1});
  for(const y of [2.66,3.69])box('#dd452b',-13.31,y,z,.031,.042,2.28);
 }
 box('#f6c21a',-13.03,3.92,5.1,.78,H-3.92,3.8);
 sign((k,w,h)=>word(k,'TREAT YOURSELF!',w/2,h/2,w*.94,h*.82,navy),-12.625,4.15,5.1,2.72,.29,{ry:right,g:.24});
 // Service island, between the fountain and first aisle. Coordinates are local to the shop.
 const x=-8.65,z=2.78;
 block(x,z,1.64,3.58);
 panel(x,.095,z,1.42,.16,3.32,'#716d68');
 panel(x,.54,z,1.54,.78,3.5,cream,.1);
 panel(x,.964,z,1.64,.075,3.58,'#b6aca0',.036);
 for(const s of [-1,1]){
  for(let j=-2;j<=2;j++){
   box('#aca99e',x+s*.771,.17,z+j*.64,.012,.7,.62);
   box('#e3dfd4',x+s*.78,.184,z+j*.64,.01,.672,.596);
   box(steel,x+s*.79,.76,z+j*.64,.02,.022,.24,0,'sh');
  }
  for(const end of [-1,1])box(steel,x+s*.43,3.34,z+end*.94,.031,H-3.34,.031,0,'sh');
  sign((k,w,h)=>{word(k,'BEAN',w*.275,h/2,w*.42,h*.64,'white');word(k,'CUP',w*.763,h/2,w*.33,h*.64,'white');k.fillStyle='#ed5026';k.fillRect(w*.506,h*.45,w*.07,h*.12)},x+s*.686,3.23,z,2.53,.4,{ry:s*right,g:.85});
 }
 box(navy,x,3,z,1.36,.46,2.72);box(ink,x,2.965,z,1.33,.035,2.69);
 for(const s of [-1,1]){
  const a=z+s*1.385;
  box(ink,x,2.81,a,1.3,.81,.062);
  sign(menu,x,3.215,a+s*.034,1.25,.76,{ry:s===1?0:Math.PI,bg:'white',g:.86});
 }
 // Back-to-back brewers with twin bean hoppers, nozzles and slotted trays.
 for(const s of [-1,1])for(const d of [-.61,.03,.67]){
  const u=x+s*.29,v=z+d;
  panel(u,1.4,v,.52,.78,.56,ink);
  box(steel,u+s*.263,1.038,v,.018,.71,.49,0,'sh');
  box('#13161b',u+s*.28,1.07,v,.02,.42,.34);
  box(ink,u+s*.33,1.46,v,.15,.25,.46);
  add('brew',new T.PlaneGeometry(.4,.21).rotateY(s*right).translate(u+s*.407,1.59,v));
  for(const j of [-1,1]){
   cyl('#422715',u,1.79,v+.125*j,.109,.085,.215,18);
   cyl('#131619',u,2.005,v+.125*j,.11,.11,.023,18);
   cyl(steel,u+s*.37,1.38,v+.037*j,.012,.01,.08,10,'sh');
  }
  box(ink,u+s*.376,1.005,v,.212,.043,.43);
  for(let j=-5;j<=5;j++)box(steel,u+s*.376,1.05,v+j*.033,.19,.006,.011,0,'sh');
 }
 for(const end of [-1,1]){
  const v=z+end*1.27;
  for(let j=-2;j<=2;j++){
   const u=x+j*.178;
   for(let i=0;i<12;i++)cyl(i%2?'#faf7ec':navy,u,1.006+i*.017,v,.058,.055,.017,14);
   box('#a88556',u,1.005,v+end*.25,.17,.081,.14);
   for(let i=0;i<6;i++)box(['#cc633e',cream,'#86afb7'][i%3],u,1.085,v+end*(.2+i*.02),.127,.063,.013);
  }
 }
 // Checkout display fronts, matching the existing register stations.
 for(const v of [-.6,3]){
  box(ink,9.35,1.035,v+.46,.33,.185,.36);
  for(let i=0;i<6;i++)box('#505257',9.181,1.07+i*.015,v+.46,.004,.005,.28);
  box('#fbf7ee',9.33,1.216,v+.46,.12,.05,.19);
  box('#27282b',9.1,1.035,v-.65,.26,.023,.34);
  box('#be4934',9.1,1.06,v-.65,.011,.003,.22);
 }
 for(let j=0;j<4;j++){
  const v=-1.54+j*1.82;
  box(ink,8.961,.08,v,.119,.89,1.79);
  for(let r=0;r<3;r++){
   const y=.117+r*.275;
   box('#212226',8.85,y,v,.27,.025,1.79);
   box('#121318',8.728,y+.013,v,.028,.036,1.79);
  }
  for(const s of [-1,1])skin('walnut',8.87,.04,v+s*.885,.29,.94,.04,1);
 }
 block(8.86,1.2,.29,7.32);
}
