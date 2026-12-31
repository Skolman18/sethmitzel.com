// How many random numbers the old Washington Street trees took. They are still drawn, so every tree, bush and fence that is
// placed after them stays exactly where it was.
export const oldDraws=(k,small,lv=3)=>lv>2?(2+k%2)*(4+oldDraws(k,small,2)):Math.ceil((lv>1?12:lv?10:15)*(small?.3:1))*6+(lv?3*(5+oldDraws(k,small,lv-1)):0);
