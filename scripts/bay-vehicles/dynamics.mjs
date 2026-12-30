// Geometry is in metres, steering angles in radians. Positive yaw turns left.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const wheelbase=k=>k.b-k.f;
export function wheelAngle(k,angle,side){
  const slope=Math.tan(angle);
  return Math.atan2(slope,1+side*k.x*slope/wheelbase(k));
}

// Critically damped sprung body, separate from tire contact and collision geometry.
export function suspension(s,k,accel,lateral,dt){
  const high=clamp((k.roof-1.28)/.68,0,1);
  const frequency=14-4*high;
  const decay=Math.exp(-frequency*dt);
  const pitch=clamp(accel*(.0015+.001*high),-.032,.025);
  const roll=clamp(-lateral*(.003+.0022*high),-.052,.052);
  const p=s.pitch-pitch,r=s.roll-roll;
  const a=s.dp+frequency*p,b=s.dr+frequency*r;
  s.pitch=pitch+(p+a*dt)*decay;
  s.roll=roll+(r+b*dt)*decay;
  s.dp=(s.dp-frequency*a*dt)*decay;
  s.dr=(s.dr-frequency*b*dt)*decay;
}
export const springs=()=>({pitch:0,roll:0,dp:0,dr:0});

// Six simulated ratios including final drive. Separate shift thresholds prevent hunting.
const ratios=[13.4,8.2,5.65,4.05,3.08,2.36];
export function instruments(s,v,radius,dt){
  const rpm=Math.abs(v)*60/(2*Math.PI*radius);
  if(v<-.08)s.gear=-1;
  else if(Math.abs(v)<=.08)s.gear=0;
  else{
    if(s.gear<1)s.gear=1;
    while(s.gear<6 && rpm*ratios[s.gear-1]>3900)s.gear++;
    while(s.gear>1 && rpm*ratios[s.gear-1]<1850)s.gear--;
  }
  const target=clamp(rpm*(s.gear<0?11.5:ratios[Math.max(0,s.gear-1)]),780,6800);
  s.rpm+=(target-s.rpm)*-Math.expm1(-11*dt);
}
