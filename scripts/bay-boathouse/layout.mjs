// Local room coordinates in metres. No existing dining table or exterior changed.
export const TABLE=Object.freeze({u:15.38,v:-4.9});
export const CABINETS=Object.freeze([.2,2.25,4.3].map(v=>({u:16.91,v})));
export const DEALER=Object.freeze({u:TABLE.u,v:TABLE.v-1.01});
export const SEATS=Object.freeze([
 {u:TABLE.u,v:TABLE.v+1.50,tu:TABLE.u,tv:TABLE.v,kind:'blackjack',index:0,ry:Math.PI},
 ...CABINETS.map(({u,v},index)=>({u:u-1.15,v,tu:u,tv:v,kind:'slots',index,ry:Math.PI/2}))
]);
export const BLOCKS=Object.freeze([
 [TABLE.u,TABLE.v+.18,2.64,1.50],
 [DEALER.u,DEALER.v,.67,.44],
 ...CABINETS.map(({u,v})=>[u-.14,v,.85,.83])
]);

// Reuse the existing first behind-counter staff location.
export const bartenderAt=W=>({u:-W/2+.9+(W/2-3.2)/2-1.5,v:-6});
