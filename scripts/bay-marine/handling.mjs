// Speeds in m/s. Positive roll banks to port. These are game tuning values.
export const hulls={
 boat:    {power:5.4,response:3.8,bank:.22,trim:.105,lift:.135,spread:1},
 pontoon: {power:3.1,response:2.6,bank:.045,trim:.042,lift:.055,spread:1.14},
 fish:    {power:6.1,response:4.3,bank:.19,trim:.108,lift:.12,spread:.92},
 wake:    {power:5.5,response:3.6,bank:.17,trim:.12,lift:.1,spread:1.32},
 cruiser: {power:3.4,response:2.3,bank:.105,trim:.079,lift:.09,spread:1.2},
 ski:     {power:8.1,response:5.6,bank:.39,trim:.135,lift:.085,spread:.58}
};
export const ease=(rate,dt)=>-Math.expm1(-rate*dt);
export function thrust(h,v,gas,top,dt){
 const speed=Math.abs(v);
 // Bleed off headway before engaging the opposite direction.
 if(v*gas<0 || !gas){
   const drag=gas?3+h.power*.48+speed*.24:.36+.14*speed+.006*speed*speed;
   return Math.sign(v)*Math.max(0,speed-drag*dt);
 }
 const limit=gas>0?top:6;
 const power=gas>0?h.power:Math.min(3,h.power*.6);
 return Math.sign(gas)*Math.min(limit,speed+power*(1-.94*(speed/limit)**2)*dt);
}
export function attitude(h,v,turn){
 const plane=Math.max(0,Math.min(1,(v-2)/9));
 const hump=Math.exp(-(((v-5.8)/3.7)**2));
 return {roll:h.bank*turn*Math.min(1,Math.abs(v)/13),
   pitch:h.trim*hump*Math.min(1,Math.max(0,v)/3)+.024*plane,
   lift:h.lift*plane*plane*(3-2*plane)};
}
export const bearing=yaw=>((Math.round(-yaw*180/Math.PI)%360)+360)%360;
