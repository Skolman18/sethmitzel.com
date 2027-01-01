// Small moves beside the captured walk: a wave, a look around, a shift of weight. Made by moves.py
export const HELLO=['RightShoulder','RightArm','RightForeArm','RightHand','RightFingerBase'];
const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
// how much of the arm belongs to the wave, t seconds into one of T seconds
export const waveWeight=(t,T)=>ease(t/.4)*ease((T-t)/.5);
// d: metres away. face: how far round he would have to look, in radians
export const greets=({d,face,wait,turning})=>!turning&&!(wait>0)&&d>2&&d<8.5&&Math.abs(face)<1.15;
// people.bin's frames with those of moves.bin behind them
export function joined({q,hip,n,bones},buffer){const k=new DataView(buffer).getUint32(0,true),h=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,k))),at=4+k,w=h.n*bones*4;
 if(buffer.byteLength!==at+w*2+h.n*6)throw new Error('moves.bin does not fit these people');
 const Q=new Int16Array(q.length+w),P=new Int16Array(hip.length+h.n*3);Q.set(q);Q.set(new Int16Array(buffer,at,w),q.length);P.set(hip);P.set(new Int16Array(buffer,at+w*2,h.n*3),hip.length);
 return{q:Q,hip:P,n:n+h.n,clips:h.clips.map(([a,s,...r])=>[a,s+n,...r])}}
