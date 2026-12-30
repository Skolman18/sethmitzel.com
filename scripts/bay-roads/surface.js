// Asphalt you can look at from a foot away: stones in binder, saw-cut patches, tar-sealed and hairline cracks, oil.
// Everything is placed by world position in metres, so roads, lots and the painted ground line up where they meet.
// Needs `sampler2D nz` (noise). roadS and roadW are made by textures.py.
export const roadSurface = `
uniform sampler2D roadS,roadW;
vec2 bayTilt=vec2(0.);float bayPave=0.;
float roadHash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
// tint: color of the worn surface. oily: how much parked cars have dripped. Gives color, roughness (a) and sets bayTilt
vec4 roadSkin(vec2 w,vec3 tint,float oily,float far){
  vec4 big=texture2D(nz,w/61.),mid=texture2D(nz,w/17.+.23);
  // two turned copies trade places, so the stones never line up into a pattern
  vec2 q=vec2(w.y,-w.x)/1.27+.37;
  vec3 s=texture2D(roadS,w/1.5).rgb,s2=texture2D(roadS,q).rgb;
  float swap=smoothstep(.40,.60,mid.r);
  vec2 g=mix(s.gb-.5,vec2(-(s2.b-.5),s2.g-.5),swap);
  float k=mix(s.r,s2.r,swap)/.292;
  float age=.62*big.r+.38*mid.g;
  vec3 c=tint*mix(1.,k,.9)*mix(.89,1.09,smoothstep(.25,.75,age));
  c*=mix(vec3(1.),vec3(1.03,1.01,.97),smoothstep(.45,.8,mid.g)); // dust in the low spots
  c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.,1.005,1.01),.8); // binder is grey
  float r=clamp(.95-.10*(k-1.),.74,.99);
  // utility cuts: newer, darker, straight edged, sealed around the rim
  vec2 id=floor(w/19.);float h=roadHash(id);
  if(h<.20){
    vec2 half_=vec2(.7+2.2*roadHash(id+3.),.6+1.5*roadHash(id+7.)),mid_=vec2(5.+9.*roadHash(id+11.),5.+9.*roadHash(id+17.));
    vec2 d=abs(w-id*19.-mid_)-half_;float e=max(d.x,d.y)+.02*(mid.b-.5),aa=max(.004,fwidth(e));
    float in_=1.-smoothstep(-aa,aa,e),rim=1.-smoothstep(.028,.028+aa,abs(e));
    c=mix(c,tint*mix(1.,k,.7)*.66,in_);c=mix(c,vec3(.030,.030,.032),rim*.9);r=mix(r,.55,rim);g*=1.-.7*rim;
  }
  vec3 m=texture2D(roadW,w/32.).rgb;
  float da=max(fwidth(w.x),fwidth(w.y));
  // cracks filled with hot tar: raised, smooth and a little shiny
  float t=m.r*.25,tw=.030+.014*(mid.b-.5),tar=(1.-smoothstep(tw-.006-da*.5,tw+.006+da*.5,t))*smoothstep(.34,.48,big.g);
  // open hairline cracks
  float o=m.g*.12,hair=(1.-smoothstep(.003,.0075+da*.6,o))*smoothstep(.40,.55,big.b+.25*(mid.r-.5))*(1.-tar)/(1.+da*22.);
  c=mix(c,vec3(.026,.026,.028),tar*.93);r=mix(r,.42,tar);g*=1.-.85*tar;
  c*=1.-.72*hair;
  float oil=m.b*oily;c*=1.-.62*oil;r=mix(r,.50,oil*.8);
  bayTilt=g*2.4*(1.-smoothstep(9.,38.,far));
  return vec4(c,r);
}
`;
// turn the light with the stones. Pavement lies flat, so its slopes are already in world directions
export const roadNormal = `
 if(bayPave>.01)normal=normalize(normal+mat3(viewMatrix)*vec3(-bayTilt.x,0.,-bayTilt.y)*bayPave);`;
