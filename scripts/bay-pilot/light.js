// The pilot block's own sky late in the day, and how many street lamps its surfaces are lit by.
// low, mid, top: sky from the horizon up. warm: the band over the sunset
export const LAMPN=12;
export const RICH={
 afternoon:{low:[1.0,.60,.37],mid:[.135,.215,.53],top:[.042,.105,.39],warm:[1.30,.47,.11]},
 dusk:{low:[.37,.195,.265],mid:[.088,.098,.305],top:[.021,.040,.150],warm:[1.42,.42,.15]}};
// The sky is a picture kept on a box and renewed a side at a time, so the richer colors are laid over it where it is shown.
// k: how much. The rest is what to add: at the horizon, in the middle, overhead, and in the band over the sunset
const v=()=>({value:[0,0,0]});
export const SKY={bzK:{value:0},bzL:v(),bzM:v(),bzT:v(),bzW:v()};
export const setRich=(day,base)=>{const R=RICH[day];for(const[u,n]of[['bzL','low'],['bzM','mid'],['bzT','top'],['bzW','warm']])SKY[u].value=R?R[n].map((a,i)=>a-base[n][i]):[0,0,0]};
export const skyHead='uniform float bzK;uniform vec3 bzL,bzM,bzT,bzW;',skyBody=`if(bzK>.002){vec3 q=normalize(d);float y=max(q.y,0.),az=max(dot(normalize(q.xz+1e-5),normalize(bzG.xz))*.5+.5,0.);
  gl_FragColor.rgb=max(gl_FragColor.rgb+bzK*(mix(mix(bzL,bzM,1.-exp(-y*3.9)),bzT,smoothstep(.3,1.,y))+bzW*pow(az,2.5)*exp(-y*6.5)),vec3(0.));}`;
