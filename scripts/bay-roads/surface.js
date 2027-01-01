// Asphalt you can look at from a foot away: stones in binder, with the cracks, black sealer and oil drips of a street in use (Seth, Jan 1, 2027).
// Everything is placed by world position in metres, so roads, lots and the painted ground line up where they meet.
// Needs `sampler2D nz` (noise). roadS is made by textures.py.
export const roadSurface = `
uniform sampler2D roadS;
vec2 bayTilt=vec2(0.);float bayPave=0.;
// a tooled joint every p metres, h metres half-wide. f is how much ground one pixel covers: where the joint is thinner
// than a pixel it fades to its true share of it, so it never breaks into dashes
float bayJoint(float x,float p,float h,float f){float a=abs(fract(x/p+.5)-.5)*p,k=max(h,f*.5);return clamp((k-a)/max(f,.0008)+.5,0.,1.)*h/k;}
// tint: color of the worn surface. Gives color, roughness (a) and sets bayTilt
vec4 roadSkin(vec2 w,vec3 tint,float far){
  vec4 big=texture2D(nz,w/61.),mid=texture2D(nz,w/17.+.23);
  // two turned copies trade places, so the stones never line up into a pattern
  vec2 q=vec2(w.y,-w.x)/1.27+.37;
  vec3 s=texture2D(roadS,w/1.5).rgb,s2=texture2D(roadS,q).rgb;
  float swap=smoothstep(.40,.60,mid.r);
  vec2 g=mix(s.gb-.5,vec2(-(s2.b-.5),s2.g-.5),swap);
  float k=mix(s.r,s2.r,swap)/.292;
  float age=big.r;
  vec3 c=tint*mix(1.,k,.9)*mix(.95,1.04,smoothstep(.25,.75,age));
  c*=mix(vec3(1.),vec3(1.012,1.004,.99),smoothstep(.45,.8,big.r)); // dust in the low spots
  c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.,1.005,1.01),.8); // binder is grey
  float r=clamp(.95-.10*(k-1.),.74,.99);
  bayTilt=g*2.4*(1.-smoothstep(9.,38.,far));
  return vec4(c,r);
}
float bayRnd(vec2 i){return fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453);}
// the blue of the noise picture is a net of cracks. Where they show is picked by slow noise that never lines up with it
float bayNet(vec2 w,float p,float lo){float pick=texture2D(nz,w/(p*4.37)+.3).r*.62+texture2D(nz,vec2(w.y,-w.x)/(p*2.13)).g*.38;return smoothstep(.25,.75,texture2D(nz,w/p).b)*smoothstep(lo,lo+.07,pick);}
float bayDrip(vec2 w,float p,float some){vec2 i=floor(w/p),f=fract(w/p);float h=bayRnd(i),k=bayRnd(i+17.3),r=.05+.26*k*k;if(h>some)return 0.;vec2 c=vec2(.25+.5*bayRnd(i+3.1),.25+.5*bayRnd(i+9.7));return(1.-smoothstep(r*.25,r,length(f-c)*p+.16*(texture2D(nz,w/1.9).g-.5)))*(.45+.55*k);}
void bayWear(vec2 w,float far,inout vec4 c){
  // iron covers
  {vec2 i=floor(w/43.),f=(fract(w/43.)-.5)*43.-24.*(vec2(bayRnd(i+12.),bayRnd(i+15.))-.5);float r=length(f),px=max(fwidth(w.x)+fwidth(w.y),.01),on=step(bayRnd(i+11.),.4),lid=on*(1.-smoothstep(-px,px,r-.33));vec2 g=abs(fract(f*9.)-.5);float waffle=mix(.5,smoothstep(.12,.2,min(g.x,g.y)),clamp(1.-px*9.,0.,1.));
   c.rgb=mix(c.rgb,vec3(.055,.05,.046)*(.55+.9*waffle),lid);c.rgb*=1.-.55*on*smoothstep(.10+px,0.,abs(r-.36));c.a=mix(c.a,.48,lid);}
  // where a street was dug up and filled again: a darker square with a sealed edge
  {vec2 i=floor(w/17.),f=(fract(w/17.)-.5)*17.-4.*(vec2(bayRnd(i+2.),bayRnd(i+5.))-.5),h=vec2(.7+1.1*bayRnd(i+7.),.6+.8*bayRnd(i+8.));float e=max(abs(f.x)-h.x,abs(f.y)-h.y),on=step(bayRnd(i+1.),.13),px=max(fwidth(w.x)+fwidth(w.y),.01);
   c.rgb*=mix(1.,.70,on*(1.-smoothstep(-px,px,e)));float rim=on*(1.-smoothstep(.02,.02+px,abs(e)))*min(1.,.04/px);c.rgb=mix(c.rgb,vec3(.016),rim*.8);c.a=mix(c.a,.62,rim);}
  float seal=bayNet(w,21.,.50),open=bayNet(vec2(w.y,-w.x)*.97+5.,8.3,.55)*(1.-seal),oil=max(bayDrip(w,3.7,.30),bayDrip(w+1.7,1.3,.10)*.7);
  c.rgb=mix(c.rgb,vec3(.016,.016,.017),seal*.82);c.a=mix(c.a,.62,seal);c.rgb*=1.-.55*open;bayTilt*=1.-seal*.8;
  c.rgb*=1.-.42*oil;c.a=mix(c.a,.60,oil*.7);}
// concrete: a few hairline cracks, damp and dirty patches
vec3 bayAge(vec2 w){float k=bayNet(w*.98+11.,9.1,.57),d=smoothstep(.52,.72,texture2D(nz,w/7.7+.1).g*.55+texture2D(nz,w/2.9).r*.45);return(1.-.42*k)*mix(vec3(1.),vec3(.86,.845,.82),d)*(1.-.16*bayDrip(w,4.9,.16));}
`;
// turn the light with the stones. Pavement lies flat, so its slopes are already in world directions
export const roadNormal = `
 if(bayPave>.01)normal=normalize(normal+mat3(viewMatrix)*vec3(-bayTilt.x,0.,-bayTilt.y)*bayPave);`;
