// The gambling room is its own building against the south end of the Boathouse. Metres.
// Boathouse coordinates: u along the waterfront, v from the parking side (-9) to the bay side (+9).
// Room coordinates: a and c run the same way, measured from the middle of the gambling room.
export const DEN=Object.freeze({u:25,v:-4.5,W:14,hd:4.5,H:4.2,shell:4.4});
// the open doorway in the Boathouse end wall: its middle, half its width, its height
export const DOOR=Object.freeze({v:-6.1,c:-1.6,half:1.2,h:2.75});
// the long window toward the bay
export const VIEW=Object.freeze({a0:-3.2,a1:6.4,y0:.6,y1:3.3});
export const TABLE=Object.freeze({a:1.2,c:.9,ry:Math.PI});
export const DEALER=Object.freeze({a:TABLE.a,c:TABLE.c+1.01,ry:Math.PI});
export const CABINETS=Object.freeze([-1.7,0,1.7,3.4,5.1].map(a=>Object.freeze({a,c:-3.9,ry:0})));
const facing=(a,c,ta,tc)=>Math.atan2(ta-a,tc-c);
export const SEATS=Object.freeze([
 ...[0,-.78,.78].map((t,spot)=>{const a=TABLE.a+Math.sin(t)*1.78,c=TABLE.c-(t?1.3:1.55);return{a,c,ta:TABLE.a,tc:TABLE.c,kind:'blackjack',index:0,spot,turn:t,ry:facing(a,c,TABLE.a,TABLE.c)}}),
 ...CABINETS.map(({a,c},index)=>({a,c:c+1.15,ta:a,tc:c,kind:'slots',index,ry:Math.PI}))
]);
// two armchairs at the window
export const LOUNGE=Object.freeze([4.55,6].map(a=>Object.freeze({a,c:2.75})));
export const BLOCKS=Object.freeze([
 [TABLE.a,TABLE.c-.18,2.64,1.5],[DEALER.a,DEALER.c,.67,.44],
 ...CABINETS.map(({a,c})=>[a,c+.14,.83,.85]),
 ...LOUNGE.map(({a,c})=>[a,c,.5,.5]),[5.275,3.1,.3,.3]
]);
// Reuse the existing first behind-counter staff location.
export const bartenderAt=W=>({u:-W/2+.9+(W/2-3.2)/2-1.5,v:-6});
