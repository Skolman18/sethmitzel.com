// Coordinates in metres. Keep this hardware in the room's merged color batch.
// Cooler ticket channels sit behind the original tags, clear of moving glass.
export function casework(box) {
  const steel="#99a5ae", gasket="#202932";
  for(let x=-9;x<=7;x++) {
    for(let row=0;row<7;row++){
      const y=.193+.303*row;
      box("#374656",x,y-.022,-7.678,.932,.034,.006);
      for(const side of [-1,1])
        box(steel,x+side*.459,y-.022,-7.677,.009,.034,.009);
    }
    // Removable upper return-air grille with a recessed black plenum.
    box(gasket,x,2.465,-7.712,.986,.128,.076);
    for(let k=0;k<5;k++)
      box(k===4?steel:"#586570",x,2.477+k*.023,-7.667,.946,.008,.025);
    for(const dx of [-.47,0,.47])
      box("#303b46",x+dx,2.469,-7.65,.012,.119,.009);
  }
}
