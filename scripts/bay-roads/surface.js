// Asphalt you can look at from a foot away: stones in binder, evenly laid and well kept. No patches, cracks or oil (Seth).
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
  float age=.62*big.r+.38*mid.g;
  vec3 c=tint*mix(1.,k,.9)*mix(.95,1.04,smoothstep(.25,.75,age));
  c*=mix(vec3(1.),vec3(1.012,1.004,.99),smoothstep(.45,.8,mid.g)); // dust in the low spots
  c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.,1.005,1.01),.8); // binder is grey
  float r=clamp(.95-.10*(k-1.),.74,.99);
  bayTilt=g*2.4*(1.-smoothstep(9.,38.,far));
  return vec4(c,r);
}
`;
// turn the light with the stones. Pavement lies flat, so its slopes are already in world directions
export const roadNormal = `
 if(bayPave>.01)normal=normalize(normal+mat3(viewMatrix)*vec3(-bayTilt.x,0.,-bayTilt.y)*bayPave);`;
