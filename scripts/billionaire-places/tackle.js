import * as T from 'three';
// The rod and line. The blank bends along its length toward whatever pulls on it and springs back when let go.
// The line is a chain of light points with weight, slack, air drag and a breeze; water holds up whatever lies on it.
const LEN=2.15,N=26,M=28;
export function makeTackle(){
 const rod=new T.Group(),m=(c,r,k=0)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:k}),dk=m('#1f2429',.32,.1),ck=m('#b08a5c',.95),mt=m('#b9c0c5',.25,.85),bk=m('#17191c',.45),put=(g,q,x=0,y=0,z=0,p=rod)=>{const o=new T.Mesh(g,q);o.position.set(x,y,z);o.castShadow=true;p.add(o);return o};
 // cork grip, reel seat, and a spinning reel hanging under it
 put(new T.CylinderGeometry(.0135,.0165,.2,16).rotateX(Math.PI/2),ck,0,0,-.2);put(new T.CylinderGeometry(.0165,.015,.2,16).rotateX(Math.PI/2),ck,0,0,.13);put(new T.SphereGeometry(.018,14,10).scale(1,1,.6),bk,0,0,.235);put(new T.CylinderGeometry(.0125,.0125,.15,14).rotateX(Math.PI/2),bk,0,0,-.03);for(const z of[-.1,.035])put(new T.TorusGeometry(.0145,.0035,8,18),mt,0,0,z);
 const reel=new T.Group();rod.add(reel);reel.position.set(0,-.012,-.04);put(new T.BoxGeometry(.009,.05,.02),bk,0,-.03,0,reel);put(new T.SphereGeometry(.026,16,12).scale(.8,1,1.15),bk,0,-.066,.018,reel);const rotor=new T.Group();rotor.position.set(0,-.066,-.022);reel.add(rotor);put(new T.CylinderGeometry(.021,.024,.024,20).rotateX(Math.PI/2),dk,0,0,0,rotor);put(new T.TorusGeometry(.03,.0016,6,20,Math.PI),mt,0,0,-.018,rotor);put(new T.CylinderGeometry(.0185,.0185,.03,20).rotateX(Math.PI/2),m('#dfe7e4',.5),0,-.066,-.05,reel);for(const z of[-.034,-.067])put(new T.CylinderGeometry(.0225,.0225,.003,20).rotateX(Math.PI/2),mt,0,-.066,z,reel);
 const crank=new T.Group();crank.position.set(.026,-.066,.02);reel.add(crank);put(new T.CylinderGeometry(.003,.003,.03,8).rotateZ(Math.PI/2),mt,.012,0,0,crank);put(new T.BoxGeometry(.004,.052,.008),mt,.027,.024,0,crank);put(new T.CapsuleGeometry(.0068,.014,4,10).rotateZ(Math.PI/2),bk,.041,.048,0,crank);
 // tapered blank; every vertex remembers how far along it sits
 const R=10,V=[],I=[],S=[],rad=s=>.0072*(1-s)**.9+.0011;for(let i=0;i<=M;i++)for(let j=0;j<=R;j++){const a=j/R*6.28318;S.push([i/M,Math.cos(a)*rad(i/M),Math.sin(a)*rad(i/M)]);V.push(0,0,0);if(i<M&&j<R){const p=i*(R+1)+j;I.push(p,p+1,p+R+1,p+1,p+R+2,p+R+1)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(V,3));g.setAttribute('normal',new T.Float32BufferAttribute(S.flatMap(q=>{const l=Math.hypot(q[1],q[2]);return[q[1]/l,q[2]/l,0]}),3));g.setIndex(I);const blank=new T.Mesh(g,m('#20262c',.28,.15));blank.material.side=2;blank.frustumCulled=false;rod.add(blank);
 const GS=[.24,.42,.58,.72,.84,.93,1],guides=GS.map((s,i)=>{const r=.0125*(1-s)**.8+.0032,o=new T.Group();put(new T.TorusGeometry(r,.0011,6,18),mt,0,-r-.0035,0,o);put(new T.CylinderGeometry(.0048*(1-s)+.0026,.0048*(1-s)+.0026,.022,10).rotateX(Math.PI/2),m('#7d1a20',.4),0,0,0,o);rod.add(o);o.r=r;return o});
 const C=Array.from({length:M+1},()=>[0,0,0,0]),Z=new T.Vector3(0,0,-1),tv=new T.Vector3(),tip=new T.Vector3();let ux=0,uy=1;
 // bx,by: how far the tip has turned sideways and up, in radians. Stiff at the grip, soft toward the tip
 const bend=(bx,by)=>{const B=Math.hypot(bx,by);if(B>1e-5){ux=bx/B;uy=by/B}let p=0,z=0;for(let i=0;i<=M;i++){const s=i/M,a=B*(.12*s+.88*s**2.5);if(i){p+=Math.sin(a)*LEN/M;z-=Math.cos(a)*LEN/M}C[i][0]=p;C[i][1]=z-.0;C[i][2]=a}const P=g.attributes.position;for(let k=0;k<S.length;k++){const[s,ox,oy]=S[k],c=C[Math.round(s*M)],o=ox*ux+oy*uy,w=-ox*uy+oy*ux,q=c[0]+o*Math.cos(c[2]);P.setXYZ(k,q*ux-w*uy,q*uy+w*ux,c[1]+o*Math.sin(c[2]))}P.needsUpdate=true;
  guides.forEach((o,i)=>{const c=C[Math.round(GS[i]*M)];o.position.set(c[0]*ux,c[0]*uy,c[1]);tv.set(Math.sin(c[2])*ux,Math.sin(c[2])*uy,-Math.cos(c[2]));o.quaternion.setFromUnitVectors(Z,tv)});tip.copy(guides.at(-1).position);tip.y-=.006};bend(0,0);
 // ---- line
 const PRE=GS.length+1,lg=new T.BufferGeometry();lg.setAttribute('position',new T.BufferAttribute(new Float32Array((PRE+N)*3),3));const line=new T.Line(lg,new T.LineBasicMaterial({color:'#eef4f5',transparent:true,opacity:.62}));line.frustumCulled=false;
 const X=Array.from({length:N},()=>new T.Vector3()),O=Array.from({length:N},()=>new T.Vector3()),d=new T.Vector3(),wind=new T.Vector3(),q=new T.Quaternion(),ax=new T.Vector3(),W=new T.Vector3();let live=false,len=1,bx=0,by=0,vx=0,vy=0;
 const breeze=(t,p)=>{const k=.55+.45*Math.sin(t*.37)*Math.sin(t*.23+1.7),a=.6+.35*Math.sin(t*.11),f=.75+.5*Math.sin(t*1.9+p.x*.6+p.y*1.3)+.25*Math.sin(t*4.3+p.z);return wind.set(Math.cos(a)*k*f,0,Math.sin(a)*k*f)};
 return{rod,line,X,tip,bend,get len(){return len},set len(v){len=v},get end(){return X[N-1]},drop(){live=false},reset(){live=false;bx=by=vx=vy=0},spin(a){crank.rotation.x-=a;rotor.rotation.z+=a*2.2},
  // at: tip in the world. end: a fixed point for the far end, or null to let it hang. o: {pull, water, floor, carry, load, heavy}
  step(dt,t,rootY,end,o){
   rod.updateMatrixWorld(true);W.copy(tip).applyMatrix4(rod.matrixWorld);W.y-=rootY;
   if(!live||W.distanceTo(X[0])>4){const sh=live&&!end?d.copy(W).sub(X[0]).clone():null;for(let i=0;i<N;i++){if(sh)X[i].add(sh);else X[i].set(W.x,W.y-len*i/(N-1),W.z);O[i].copy(X[i])}live=true}
   if(o.carry)for(let i=1;i<N;i++){X[i].add(o.carry);O[i].add(o.carry)}
   const n=Math.max(1,Math.min(4,Math.ceil(dt/.0085))),h=Math.min(dt,.05)/n,seg=len/(N-1),taut=end?end.distanceTo(W)/Math.max(.01,len):0;
   for(let s=0;s<n;s++){const f=(s+1)/n;
    for(let i=1;i<N;i++){const x=X[i],p=O[i],last=i===N-1,wet=o.water!=null&&x.y<=o.water+.012,air=last?.35:3.2,k=wet?.9:Math.exp(-air*h);d.copy(x).sub(p).multiplyScalar(k);p.copy(x);if(last&&d.length()>2.6*h)d.setLength(2.6*h);const w=breeze(t+s*h,x),a=last?.28:wet?.04:1.5;x.add(d);x.x+=w.x*a*h*h;x.z+=w.z*a*h*h;x.y-=(wet?0:last?9.8:end?4.2:9.8)*h*h}
    X[0].lerp(W,f);if(end)X[N-1].lerp(end,f);
    const it=end?22:26;for(let r=0;r<it;r++){for(let i=1;i<N;i++){const a=X[i-1],b=X[i];d.copy(b).sub(a);const l=d.length();if(l<=seg||l<1e-7)continue;const wa=i===1?0:1,wb=i===N-1?(end?0:.06):1,c=(l-seg)/l/(wa+wb||1);if(wa)a.addScaledVector(d,c*wa);if(wb)b.addScaledVector(d,-c*wb)}}
    if(o.water!=null)for(let i=1;i<N-(end?1:0);i++)if(X[i].y<o.water+.01){X[i].y=o.water+.01}}
   X[0].copy(W);if(end)X[N-1].copy(end);
   // the rod answers to the pull of the line, with a little spring of its own
   d.copy(X[2]).sub(W).normalize();q.setFromRotationMatrix(rod.matrixWorld).invert();ax.copy(d).applyQuaternion(q);const tx=ax.x*o.pull+(o.sx||0),ty=ax.y*o.pull+(o.sy||0),w0=15,z=.2,H=Math.min(dt,.05)/3;for(let i=0;i<3;i++){vx+=((tx-bx)*w0*w0-2*z*w0*vx)*H;vy+=((ty-by)*w0*w0-2*z*w0*vy)*H;bx+=vx*H;by+=vy*H}const B=Math.hypot(bx,by);if(B>1.75){bx*=1.75/B;by*=1.75/B}bend(bx,by);
   // draw: from the reel through every guide, then out
   rod.updateMatrixWorld(true);const A=lg.attributes.position,set=(i,v)=>A.setXYZ(i,v.x,v.y,v.z);d.set(0,-.07,-.1).applyMatrix4(rod.matrixWorld);d.y-=rootY;set(0,d);guides.forEach((c,i)=>{d.set(0,-c.r-.0035,0).applyMatrix4(c.matrixWorld);d.y-=rootY;set(i+1,d)});X[0].copy(d);for(let i=0;i<N;i++)set(PRE+i,X[i]);A.needsUpdate=true;return taut},
  get bent(){return Math.hypot(bx,by)}}}
