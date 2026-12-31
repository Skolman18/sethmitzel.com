// Clay pavers on the walk in front of Beer & Fish: running bond, 20 by 10 cm, a dark border course. Written into the plaza's own
// surface program (block.js), so it takes the lamps, the shade and the leaves with everything else there. Color only.
export const WALK=[957.4,1000.6,-685.95,-681.35];
const f=n=>'('+n.toFixed(2)+')';
export const BRICK=`{vec2 lo=bP.xz-vec2(${f(WALK[0])},${f(WALK[2])}),hi=vec2(${f(WALK[1])},${f(WALK[3])})-bP.xz;float rim=min(min(lo.x,lo.y),min(hi.x,hi.y));
     if(rim>0.&&h<.12){vec2 u=rim<.21?(min(lo.x,hi.x)<min(lo.y,hi.y)?bP.zx:bP.xz):bP.xz;bool edge=rim<.21;
      vec2 sz=edge?vec2(.105,.21):vec2(.205,.105),g=edge?vec2(u.x,rim):u;g/=sz;if(!edge)g.x+=.5*mod(floor(g.y),2.);vec2 id=floor(g),t=fract(g);vec2 d=min(t,1.-t)*sz,w=max(fwidth(u),vec2(.0004));
      float far=1.-smoothstep(.016,.06,max(w.x,w.y)),r1=bh(id+vec2(3.1,7.7)),r2=bh(id+vec2(51.3,2.9)),sandy=1.-smoothstep(.0035,.0035+max(w.x,w.y),min(d.x,d.y));
      vec3 b=mix(vec3(.27,.105,.070),vec3(.40,.185,.120),r1);b=mix(b,vec3(.20,.105,.085),step(.82,r2)*.8);b=mix(b,vec3(.44,.27,.19),step(.93,r1)*.6);if(edge)b*=.62;
      b*=.80+.42*texture2D(bN,bP.xz/.37).r;b*=.86+.28*texture2D(bN,bP.xz/3.1).g;
      vec3 flat_=(edge?.62:1.)*vec3(.315,.150,.102);b=mix(flat_,mix(b,vec3(.215,.185,.150),sandy*.85),max(far,.25*(1.-smoothstep(.06,.2,max(w.x,w.y)))));
      c=mix(c,b,smoothstep(0.,.006+max(w.x,w.y),rim));}}`;
