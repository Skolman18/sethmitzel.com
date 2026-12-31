// Draws the deck: writes deck.html, a sheet of 52 faces and the back, 9 across, 320 x 448 each. sheet.py takes its picture as deck.webp.
//   npm i @letele/playing-cards react@18 react-dom@18 @babel/runtime   (in a scratch folder), then: node faces.mjs <that folder>
// The court figures are Adrian Kennard's, CC0 public domain, from @letele/playing-cards. Everything else is drawn here.
import fs from 'node:fs';import path from 'node:path';import {createRequire} from 'node:module';import {pathToFileURL} from 'node:url';
const dir=path.resolve(process.argv[2]),req=createRequire(pathToFileURL(path.join(dir,'x.js'))),React=req('react'),{renderToStaticMarkup:S}=req('react-dom/server');
fs.copyFileSync(path.join(dir,'node_modules/@letele/playing-cards/dist/index.esm.js'),path.join(dir,'courts.mjs'));const C=await import(pathToFileURL(path.join(dir,'courts.mjs')));
const W=320,H=448,R=['A','2','3','4','5','6','7','8','9','10','J','Q','K'],Q=['S','H','D','C'],RED='#c4152b',INK='#14161a';
// suit shapes in a box 100 wide, centered on 0,0
const P={H:'M0 48C-14 28-50 6-50-20-50-38-37-48-24-48-12-48-4-41 0-30 4-41 12-48 24-48 37-48 50-38 50-20 50 6 14 28 0 48Z',D:'M0-52C10-34 24-15 40 0 24 15 10 34 0 52-10 34-24 15-40 0-24-15-10-34 0-52Z',
 S:'M0-52C14-30 48-10 48 16 48 32 37 41 25 41 15 41 8 36 4 28 5 40 10 48 18 52H-18C-10 48-5 40-4 28-8 36-15 41-25 41-37 41-48 32-48 16-48-10-14-30 0-52Z',
 C:'M0-50C14-50 24-40 24-27 24-20 21-14 16-9 20-11 24-12 28-12 40-12 50-2 50 11 50 24 40 34 28 34 17 34 8 28 4 18 5 34 10 46 19 52H-19C-10 46-5 34-4 18-8 28-17 34-28 34-40 34-50 24-50 11-50-2-40-12-28-12-24-12-20-11-16-9-21-14-24-20-24-27-24-40-14-50 0-50Z'};
const pip=(q,x,y,s,f)=>`<path d="${P[q]}" transform="translate(${x} ${y}) scale(${s/100*(f?-1:1)})" fill="${/[HD]/.test(q)?RED:INK}"/>`;
const L=113,M=160,N=207,T=74,B=374,m=(T+B)/2,t3=T+(B-T)/3,b3=B-(B-T)/3;
const SPOTS={2:[[M,T],[M,B]],3:[[M,T],[M,m],[M,B]],4:[[L,T],[N,T],[L,B],[N,B]],5:[[L,T],[N,T],[M,m],[L,B],[N,B]],6:[[L,T],[N,T],[L,m],[N,m],[L,B],[N,B]],7:[[L,T],[N,T],[M,(T+m)/2],[L,m],[N,m],[L,B],[N,B]],
 8:[[L,T],[N,T],[M,(T+m)/2],[L,m],[N,m],[M,(B+m)/2],[L,B],[N,B]],9:[[L,T],[N,T],[L,t3],[N,t3],[M,m],[L,b3],[N,b3],[L,B],[N,B]],10:[[L,T],[N,T],[M,(T+t3)/2],[L,t3],[N,t3],[L,b3],[N,b3],[M,(B+b3)/2],[L,B],[N,B]]};
const face=(r,q)=>{const col=/[HD]/.test(q)?RED:INK,ten=r==='10',index=`<text x="${ten?41:37}" y="80" text-anchor="middle" font-family="'Liberation Serif',Georgia,serif" font-weight="700" font-size="92" ${ten||r==='Q'||r==='K'?`textLength="${ten?64:52}" lengthAdjust="spacingAndGlyphs"`:''} fill="${col}">${r}</text>${pip(q,37,118,48)}`;
 let mid='';if(r==='A')mid=pip(q,M,m,q==='S'?190:150)+(q==='S'?`<path d="${P.S}" transform="translate(${M} ${m}) scale(1.62)" fill="none" stroke="#fdfcf8" stroke-width="1.6"/>`:'');
 else if(SPOTS[r])mid=SPOTS[r].map(([x,y])=>pip(q,x,y,52,y>m+1)).join('');
 else{const s=S(React.createElement(C[q+r.toLowerCase()],{})).replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'').replace(/="(red|#f00)"/gi,`="${RED}"`).replace(/="#44F"/gi,'="#233f86"').replace(/="#fc4"/gi,'="#dfb04a"');
  mid=`<svg x="70" y="46" width="180" height="356" viewBox="-83 -131.5 166 263" preserveAspectRatio="none">${s}</svg><rect x="70" y="46" width="180" height="356" rx="3" fill="none" stroke="#233f86" stroke-width="2.4"/>`}
 return `<rect width="320" height="448" fill="#fdfcf8"/>${mid}${index}<g transform="rotate(180 160 224)">${index}</g>`};
let lat='';for(let y=0;y<27;y++)for(let x=0;x<18;x++){const X=34+x*15+(y%2)*7.5,Y=34+y*15;if(X<292&&Y<420)lat+=`<path d="M${X} ${Y-7}l6.5 7-6.5 7-6.5-7z" fill="none" stroke="#c98f86" stroke-width="1.4"/><circle cx="${X}" cy="${Y}" r="1.5" fill="#f3dcc0"/>`}
const wave=y=>`<path d="M118 ${y}c14-12 28-12 42 0s28 12 42 0" fill="none" stroke="#f3dcc0" stroke-width="6" stroke-linecap="round"/>`;
const back=`<rect width="320" height="448" fill="#fdfcf8"/><rect x="17" y="17" width="286" height="414" rx="11" fill="#741a26"/>${lat}<rect x="23" y="23" width="274" height="402" rx="8" fill="none" stroke="#f3dcc0" stroke-width="3"/><circle cx="160" cy="224" r="66" fill="#741a26" stroke="#f3dcc0" stroke-width="3.5"/><circle cx="160" cy="224" r="57" fill="none" stroke="#f3dcc0" stroke-width="1.4"/>${wave(202)}${wave(224)}${wave(246)}`;
const all=[...Q.flatMap(q=>R.map(r=>face(r,q))),back];
fs.writeFileSync(path.join(dir,'deck.html'),`<body style="margin:0;background:#fdfcf8">${all.map((s,i)=>`<svg style="position:absolute;left:${i%9*W}px;top:${(i/9|0)*H}px" width="${W}" height="${H}" viewBox="0 0 320 448">${s}</svg>`).join('')}</body>`);
