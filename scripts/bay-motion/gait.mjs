// Animation state only. Collision, navigation and camera speed remain authoritative.
export const tau = 2*Math.PI;
export const damp = (rate, dt) => -Math.expm1(-rate*dt);
export function smooth(x) {
  const t = Math.min(1,Math.max(0,x));
  return t*t*(3-2*t);
}

// One cycle covers two steps. The clips carry frame count, fps and capture speed.
export const stride = clip => clip[2]*clip[4]/clip[3];
// Left ankle reaches forward at walk frame 12/24 and run frame 6/20.
export const runOffset = 6/20 - 12/24;

export function advanceBody(state,dt,speed,walk,run) {
  const old=state.v;
  state.v+=(speed-old)*damp(speed>old ? 10 : 15,dt);
  // his everyday pace in the game (2.3 m/s) is a brisk walk, not a walk with some of a run mixed into it
  state.running=smooth((state.v-2.4)/1.5);
  state.moving=smooth(state.v/.76);
  const length=walk+(run-walk)*state.running;
  // Measure travel rather than filtered velocity. Never keep stepping at a wall.
  // Limit cadence at the game's accelerated travel settings.
  state.ph=(state.ph+Math.min(speed/length,1.88)*dt)%1;
  const tilt=Math.max(-.055,Math.min(.085,(speed-old)*.044));
  state.inertia+=(tilt-state.inertia)*damp(8,dt);
}

// Approach the end of a promenade, transfer weight, pivot, then restart.
// The center of the turn stays on the original path.
// how long he takes to turn around at the end of a path
export const PIVOT=1.25;
export function advancePath(p,dt,stop) {
  if(p.turn>0){
    p.turn=Math.max(0,p.turn-dt);
    p.go=0;
    if(!p.turn)p.d=-p.d;
    return;
  }
  const left=p.d>0?p.b-p.t:p.t-p.a;
  const target=stop?0:Math.min(1,Math.sqrt(Math.max(0,2*2.3*left))/p.v);
  p.go+=(target-p.go)*damp(target<p.go?9:5,dt);
  if(stop && p.go<.005)p.go=0;
  const step=p.v*p.go*dt;
  if(step>=left && !stop){
    p.t=p.d>0?p.b:p.a;
    p.go=0;
    p.turn=PIVOT;
  }else p.t+=p.d*Math.min(left,step);
}

export function heading(current,target,dt) {
  const delta=Math.atan2(Math.sin(target-current),Math.cos(target-current));
  const limit=7*dt;
  return current+Math.max(-limit,Math.min(limit,delta*damp(13,dt)));
}
