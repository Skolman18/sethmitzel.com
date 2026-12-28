// Which computers get the lighter version. Graphics built into the processor (Intel, and AMD without a card of its own) share the
// computer's memory and are ten times slower than a real card; "soft" has no graphics chip at work at all. ?lite=1 tries it anywhere
export const LITE={on:false,soft:false};
export const judge=r=>{const g=r.getContext(),x=g.getExtension('WEBGL_debug_renderer_info'),n=String(x&&g.getParameter(x.UNMASKED_RENDERER_WEBGL)||'');LITE.name=n;
 LITE.soft=/SwiftShader|Basic Render|llvmpipe|Software/i.test(n);LITE.on=/[?&]lite=1/.test(location.search)||!/[?&]lite=0/.test(location.search)&&(LITE.soft||/Intel/i.test(n)||/Radeon(\(TM\))?( RX)? (Vega|Graphics)|Adreno|Mali/i.test(n));window.LITE=LITE;return LITE};
// how much closer a scope brings things, so what you look at through it is drawn as if you stood nearer
export const ZOOM={k:1};
