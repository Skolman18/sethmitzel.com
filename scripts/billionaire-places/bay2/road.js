// South Washington has four lanes from the roundabout at Burleigh down to the harbor, then narrows to two: center, half width and height
const ease=(z,a,b)=>{const t=Math.min(1,Math.max(0,(z-a)/(b-a)));return t*t*(3-2*t)};
export const RB=[1212,-2472,23.5,10.5,5.5],SW=-540,RN=-2451; // roundabout: center, outer edge, island, height
export const roadX=z=>1213+.6*ease(z,-1100,-880)-2.6*ease(z,-600,SW)-.8*ease(z,-2436,-2451),roadW=z=>7.4-.4*ease(z,-1100,-880)-3*ease(z,-600,SW),roadY=z=>5.185+.33*ease(z,-2425,-2449);
