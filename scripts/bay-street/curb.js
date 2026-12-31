// Curbs that have been through some winters: dirt in the gutter, chipped edges, joints every 3 m and a few cracks. Color only, the shape stays.
// Across the curb, metres from the middle of the street: gutter 4.58 to 5, face to 5.05, top to 5.19, back down to 5.6 (around.js)
export const wornCurb=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vCb;').replace('#include <uv_vertex>','#include <uv_vertex>\n vCb=uv;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vCb;').replace('#include <color_fragment>',`#include <color_fragment>
 {float a=abs(vCb.x),l=vCb.y+(vCb.x>0.?37.:0.);vec3 n1=texture2D(nz,vec2(l,a)/2.3).rgb,n2=texture2D(nz,vec2(l,a*2.)/.62+.37).rgb,n3=texture2D(nz,vec2(l/19.,.4)).rgb;vec3 c=diffuseColor.rgb;
  // silt and leaf stain washed along the gutter
  float g=smoothstep(4.60,4.97,a+.16*(n1.r-.5))*(1.-smoothstep(4.985,5.03,a));c=mix(c,vec3(.115,.092,.066),g*(.30+.55*n3.r)*(.55+.7*n2.g));
  // tire marks and grime on the face, weather on top
  c*=1.-.34*smoothstep(4.99,5.02,a)*(1.-smoothstep(5.05,5.09,a))*(.4+n1.g);c*=mix(1.,.80+.36*n1.b,.75);
  // corners knocked off by plows
  float chip=smoothstep(.60,.68,n1.r*.62+n2.b*.46)*smoothstep(5.015,5.04,a)*(1.-smoothstep(5.09,5.135,a+.05*(n2.r-.5)));c=mix(c,vec3(.30,.275,.235)*(.55+.9*n2.g),chip*.85);
  // joints, and here and there a crack beside one
  float q=abs(fract(l/3.)-.5)*3.,w=max(fwidth(l),.004);c*=1.-.62*(1.-smoothstep(.006,.006+w,abs(1.5-q)))*(1.-smoothstep(.02,.10,w));
  float k=fract(sin(floor(l/3.)*12.9898)*43758.5453),m=(k-.5)*2.2+.10*sin(a*21.+k*40.)+.05*sin(a*57.),e=(fract(l/3.)-.5)*3.;c*=1.-.5*step(.66,k)*(1.-smoothstep(.003,.003+w,abs(e-m)))*(1.-smoothstep(.02,.08,w));
  diffuseColor.rgb=c;}`)};
