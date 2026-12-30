// Which computers get the lighter version. Graphics built into the processor (Intel, and AMD without a card of its own) share the
// computer's memory and are ten times slower than a real card; "soft" has no graphics chip at work at all. ?lite=1 tries it anywhere
export const LITE={on:false,soft:false};
export const judge=r=>{const g=r.getContext(),x=g.getExtension('WEBGL_debug_renderer_info'),n=String(x&&g.getParameter(x.UNMASKED_RENDERER_WEBGL)||'');LITE.name=n;
 LITE.soft=/SwiftShader|Basic Render|llvmpipe|Software/i.test(n);LITE.on=/[?&]lite=1/.test(location.search)||!/[?&]lite=0/.test(location.search)&&(LITE.soft||/Intel/i.test(n)||/Radeon(\(TM\))?( RX)? (Vega|Graphics)|Adreno|Mali/i.test(n));window.LITE=LITE;return LITE};
// how much closer a scope brings things, so what you look at through it is drawn as if you stood nearer
export const ZOOM={k:1};

// Graphics settings: High, Medium and Low, changed while you play (Menu, Graphics). Auto starts from the graphics chip's name and
// steps down by itself when it cannot keep up. px: most dots drawn. q: 1 full contact shadows and glow, .5 lighter, 0 none, and no
// grass blades. samples: smoothing of edges. shadow: size of the shadow picture. edge: how soon lighter shapes are used (more is
// sooner). tiny: things smaller than this are left out. every: moving shadows are redrawn each so many frames
const LEVELS={high:{px:2.7e6,q:1,samples:4,shadow:4096,edge:.0011,tiny:.0006,every:3,mirror:1,tiles:16},
 medium:{px:1.8e6,q:.5,samples:2,shadow:2048,edge:.0019,tiny:.0009,every:4,mirror:0,tiles:22},
 low:{px:1.1e6,q:0,samples:0,shadow:1024,edge:.0036,tiny:.0018,every:8,mirror:0,tiles:34}};
export const ORDER=['high','medium','low'],GFX={auto:true,level:'high',...LEVELS.high,change:[]};
const use=l=>{Object.assign(GFX,LEVELS[l],{level:l});
 // small graphics chips keep the smaller picture they always had
 if(LITE.on)Object.assign(GFX,{px:Math.min(GFX.px,1.5e6),mirror:0,edge:Math.max(GFX.edge,.0024),shadow:Math.min(GFX.shadow,2048),tiles:Math.max(28,GFX.tiles)});for(const f of GFX.change)f()};
export const startLevel=phone=>{const n=LITE.name||'';return LITE.soft||/\b(U?HD) Graphics/i.test(n)?'low':LITE.on||phone?'medium':'high'};
let first='high';
export const setupGfx=phone=>{first=startLevel(phone);const w=/[?&]gfx=(high|medium|low)/.exec(location.search);GFX.auto=!w;use(w?w[1]:first);window.GFX=GFX;window.setGfx=setGfx};
export const setGfx=l=>{GFX.auto=l==='auto';use(GFX.auto?first:l)};
// Auto only: one step lighter. Remembered for the rest of the visit, so it does not swing back and forth
export const stepDown=()=>{const i=ORDER.indexOf(GFX.level);if(!GFX.auto||i>1)return false;first=ORDER[i+1];use(first);return true};
