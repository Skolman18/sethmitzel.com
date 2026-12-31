import {taps,liquid} from '../../bay-shop/service.js';
import { sandwich } from "./sandwich.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { foodInfo, makePackage } from "./packaging.js";

function mesh(parent, geometry, color, x, y, z) {
  const m = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({ color, roughness: 0.69 }),
  );
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function oval(parent, c, x, y, z, w, h, d) {
  const m = mesh(parent, new T.SphereGeometry(1, 24, 16), c, x, y, z);
  m.scale.set(w, h, d);
  return m;
}
function strand(group, color, points, r) {
  const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  return mesh(
    group,
    new T.TubeGeometry(path, 24, r, 12, false),
    color,
    0,
    0,
    0,
  );
}
// Grip measured in metres. Fingers wrap from the palm around the far side of
// the package. The thumb rests on the near face below the product name.
function grip(g, w, d, h) {
  const skin = 0xc2825e,
    nail = 0xe0a18a,
    r = w / 2,
    b = d / 2,
    y = Math.min(0.053, h * 0.3);
  const palm = new T.Group();
  g.add(palm);
  palm.position.y = y;
  oval(palm, skin, r + 0.015, 0, -0.008, 0.029, 0.05, 0.041).rotation.z = 0.35;
  oval(palm, skin, r - 0.009, 0, -b - 0.009, 0.044, 0.046, 0.018);
  const wrist = new T.Vector3(r + 0.022, -0.029, 0.001),
    end = new T.Vector3(r + 0.108, -0.215, 0.115);
  const arm = mesh(
    palm,
    new T.CylinderGeometry(0.029, 0.046, wrist.distanceTo(end), 32),
    skin,
    0,
    0,
    0,
  );
  arm.position.lerpVectors(end, wrist, 0.5);
  arm.quaternion.setFromUnitVectors(
    new T.Vector3(0, 1, 0),
    wrist.clone().sub(end).normalize(),
  );
  const band = mesh(
    palm,
    new T.CylinderGeometry(0.034, 0.035, 0.021, 36),
    0x182535,
    0,
    0,
    0,
  );
  band.position.lerpVectors(wrist, end, 0.23);
  band.quaternion.copy(arm.quaternion);
  const watch = mesh(
    palm,
    new RoundedBoxGeometry(0.037, 0.031, 0.012, 3, 0.005),
    0x243544,
    band.position.x,
    band.position.y + 0.011,
    band.position.z + 0.026,
  );
  watch.rotation.z = 0.64;
  for (let j = 0; j < 4; j++) {
    const a = 0.032 - j * 0.02,
      rr = 0.0096 - j * 0.00048,
      reach = Math.min(0.046, r + 0.007) - Math.abs(1 - j) * 0.003;
    const tip = [-reach + 0.007, a - 0.005, b * 0.65];
    strand(
      palm,
      skin,
      [
        [r + 0.006, a, -0.016],
        [0.003, a, -b - 0.009],
        [-reach + 0.004, a, -b * 0.82],
        [-reach - 0.004, a - 0.003, 0],
        tip,
      ],
      rr,
    );
    oval(palm, skin, ...tip, rr, rr, rr);
  }
  const x = r - 0.018;
  strand(
    palm,
    skin,
    [
      [r + 0.021, -0.016, 0.005],
      [r + 0.014, 0, b * 0.85],
      [r + 0.003, 0.009, b + 0.009],
      [x, 0.017, b + 0.008],
    ],
    0.0116,
  );
  oval(palm, skin, x, 0.017, b + 0.008, 0.013, 0.011, 0.011).rotation.z = -0.36;
  oval(palm, nail, x, 0.019, b + 0.018, 0.008, 0.006, 0.002).rotation.z = -0.36;
}
function food(g, id, w, h, d) {
  const y = h * 0.865;
  oval(g, 0x37231b, 0, y - 0.002, 0, w * 0.46, 0.002, d * 0.33);
  const colors = [0xd78932, 0xfda439, 0xaf2434, 0x7e3925, 0xfbd259];
  for (let k = -2; k <= 2; k++) {
    const x = w * k * 0.145,
      yy = y + 0.002 + Math.cos(k * 4) * 0.004;
    if (id === 0) {
      mesh(
        g,
        new T.CylinderGeometry(0.0035, 0.0035, 0.031, 10),
        0xb86720,
        x,
        yy,
        0,
      ).rotation.z = 0.45 * Math.sin(k * 7 + 2);
      continue;
    }
    if (id === 72 || id === 3 || id === 9) {
      const c =
        id === 72
          ? colors[k + 2]
          : id === 0
            ? 0xbe6920
            : id === 9
              ? 0xc3341b
              : 0xed7815;
      strand(
        g,
        c,
        [
          [x, yy - 0.007, 0],
          [x + 0.005, yy + 0.011, 0.002],
          [x - 0.005, yy + 0.015, 0],
        ],
        0.004,
      );
    } else if ([4, 5, 14, 70, 12].includes(id)) {
      if (k === 0)
        mesh(
          g,
          new RoundedBoxGeometry(w * 0.82, 0.025, d * 0.67, 2, 0.003),
          id === 70 ? 0x168aca : id === 14 ? 0xba7639 : 0x562916,
          0,
          yy,
          0,
        );
    } else if ([1, 2, 8, 10].includes(id)) {
      const piece = oval(
        g,
        id === 1 ? 0xed7c20 : 0xffcd69,
        x,
        yy,
        0,
        0.016,
        0.018,
        0.002,
      );
      piece.rotation.set(0.16, k * 0.49, k * 0.48);
    } else if (id === 73) {
      mesh(
        g,
        new T.CylinderGeometry(0.006, 0.006, 0.021, 12),
        0xc98139,
        x,
        yy,
        0,
      ).rotation.z = k * 0.22;
    } else {
      for (let j = 0; j < 5; j++)
        oval(
          g,
          id === 71
            ? [0xd6276b, 0xebce21, 0x27a694, 0xfe7229, 0xb946b3][j]
            : id === 11
              ? 0xffe5ac
              : id === 13
                ? 0xd7a969
                : colors[k + 2],
          x + 0.004 * Math.sin(j * 2),
          yy + 0.004 * Math.cos(j * 2),
          0.003 * Math.sin(j),
          0.005,
          0.005,
          0.004,
        );
    }
  }
}
function opened(g, id, { drink, can, h, w, d }) {
  if (!drink) return food(g, id, w, h, d);
  if (can) {
    if (id >= 75)
      mesh(
        g,
        new T.TorusGeometry(0.0053, 0.0013, 8, 20),
        0xe4e5e6,
        0,
        h + 0.001,
        0.006,
      ).rotation.x = Math.PI / 2;
    oval(g, 0x171b20, 0, h + 0.0001, -0.011, 0.009, 0.0004, 0.007);
  } else {
    const r = w * (id < 24 ? 0.24 : 0.2),
      y = id >= 75 ? h - 0.006 : h * 0.919;
    mesh(g, new T.CylinderGeometry(r, r, 0.009, 32), 0xe5e8de, 0, y + 0.003, 0);
    for (let j = 0; j < 3; j++)
      mesh(
        g,
        new T.TorusGeometry(r, 0.0011, 8, 40),
        0xc2c8c7,
        0,
        y + j * 0.0036,
        0,
      ).rotation.x = Math.PI / 2;
    oval(g, 0x282325, 0, y + 0.0076, 0, r - 0.001, 0.0003, r - 0.001);
  }
}
function dispose(group) {
  group.traverse((o) => {
    if (o.isMesh) {
      o.geometry.dispose();
      for (const m of [].concat(o.material)) m.dispose();
    }
  });
  group.clear();
}
function hotMeal(g, unit) {
  const {id, left, open}=unit;
  const food = new T.Group();
  g.add(food);
  // A paper sleeve stays around the bottom as the exposed end is eaten.
  const paper = open?.032:.108;
  mesh(g,new RoundedBoxGeometry(.128,paper,.118,4,.012),0xfff3d8,0,paper/2,0);
  for(let i=-4;i<=4;i++)
    mesh(g,new T.BoxGeometry(.006,paper,.001),0xb63324,i*.013,paper/2,.059).rotation.z=.15;
  if(!open)return;
  if(id===-11||id===-12){
    for(let i=0;i<left*5;i++){
      const fish=id===-11&&i%5===0;
      const h=.076+.025*Math.cos(i*7)+(fish?.025:0);
      const m=mesh(food,new RoundedBoxGeometry(fish?.03:.01,h,fish?.024:.01,4,.004),fish?0xb86723:0xfbc458,(i%5-2)*.02,h/2+.019,(i%3-1)*.03);
      m.rotation.z=(2-i%5)*.15;
      m.rotation.x=Math.sin(i)*.28;
    }
    return;
  }
  if(id===-13){
    for(let i=0;i<left;i++){
      const slice=new T.Group();food.add(slice);slice.rotation.z=(i-1)*.48;
      const shape=new T.Shape();shape.moveTo(0,0);shape.lineTo(-.032,.1);shape.lineTo(.032,.1);shape.closePath();
      mesh(slice,new T.ExtrudeGeometry(shape,{depth:.005,bevelEnabled:false}),0xf8ad38,0,.012,i*.021);
      oval(slice,0xbb6720,0,.11,i*.021,.035,.008,.009);
      for(const [x,y] of [[0,.055],[-.012,.087],[.011,.083]])oval(slice,0xbd3621,x,y,i*.021+.006,.009,.009,.002);
    }
    return;
  }
  oval(food,0xd18335,0,.029,0,.058,.014,.055);
  oval(food,0x69301d,0,.047,0,.057,.011,.054);
  mesh(food,new RoundedBoxGeometry(.099,.004,.097,2,.002),0xffae14,0,.055,0).rotation.y=.31;
  for(let i=0;i<17;i++){
    const a=i*2*Math.PI/17;
    oval(food,0x659126,.044*Math.cos(a),.062+.003*Math.sin(i*4),.044*Math.sin(a),.018,.005,.017);
  }
  oval(food,0xc63621,.004,.07,0,.05,.005,.05);
  oval(food,0xdf9038,0,.087,0,.058,.022,.055);
  for(let i=1;i<=42;i++){
    const r=Math.sqrt(i/43)*.048;
    oval(food,0xffdf9b,r*Math.cos(i*2.4),.087+.022*Math.sqrt(1-(r/.056)**2),r*Math.sin(i*2.4),.002,.00085,.001);
  }
  if(left<3) for(const m of food.children){
    m.geometry.scale(...m.scale.toArray());m.scale.setScalar(1);
    const v=m.geometry.attributes.position;
    for(let i=0;i<v.count;i++){
      const edge=(left===2?-.017:.019)+.005*Math.cos(240*(v.getZ(i)+m.position.z));
      v.setX(i,Math.max(edge-m.position.x,v.getX(i)));
    }
    m.geometry.computeVertexNormals();
  }
}

import {mark,iceColors} from './carryout.js'

function carryPizza(g,unit){
 const paper=0xfff7e1,green=0x006647,red=0xcd2135
 const tray=new T.Group();g.add(tray)
 const box=(c,x,y,z,w,h,d)=>mesh(tray,new RoundedBoxGeometry(w,h,d,2,.001),c,x,y,z)
 box(0xc78a4e,0,0,0,.369,.004,.369)
 for(const s of [-1,1]){
  box(paper,.182*s,.021,0,.004,.043,.367)
  box(paper,0,.021,.182*s,.363,.043,.004)
  box(s===1?red:green,s*.09,.008,.184,.18,.012,.003)
 }
 mark(tray,'papa',0,.028,.1845,.13)
 for(const side of [-1,1]){
  const arm=new T.Group();tray.add(arm);arm.scale.x=side;arm.position.set(.128,-.025,.075)
  oval(arm,0xcf905c,0,0,0,.057,.025,.06)
  oval(arm,0xcf905c,.058,.043,.028,.016,.032,.017);oval(arm,0xcf905c,.047,.072,.027,.02,.013,.014)
  mesh(arm,new T.CylinderGeometry(.032,.044,.26,24),0xc58454,.034,-.084,.103).rotation.set(-.89,0,.25)
 }
 if(!unit.open){
   box(paper,0,.045,0,.37,.004,.37)
   for(const s of [-1,1]){
     box(s<0?green:red,0,.0475,.166*s,.365,.001,.034)
     for(let i=0;i<6;i++)box(s<0?red:green,s*.167,.0475,(i-2.5)*.05,.03,.001,.025)
   }
   mark(tray,'papa',0,.048,0,.294).rotation.x=-Math.PI/2
   for(let i=0;i<9;i++){
    const a=i*2*Math.PI/9
    oval(tray,i%2?red:green,.111*Math.cos(a),.047,.113*Math.sin(a),.011,.001,.009)
   }
   return
 }
 const slice=Math.PI/4
 for(let i=0;i<unit.left;i++){
   const wedge=new T.Group();tray.add(wedge);wedge.rotation.y=i*slice
   for(const [r,y,c] of [[.171,.011,0xd48b3b],[.157,.019,0xbd451c],[.152,.022,0xffc14a]])
    mesh(wedge,new T.CylinderGeometry(r,r,y===.011?.016:.004,16,1,false,.009,slice-.018),c,0,y,0)
   for(let j=0;j<20;j++){
    const a=.08+(j*.373% .63),r=.042+(j*.037%.098)
    oval(wedge,0xe99532,r*Math.sin(a),.024,r*Math.cos(a),.004,.001,.003)
   }
   if(unit.id===-20)for(const [a,r] of [[.38,.073],[.21,.128],[.58,.128]])
    mesh(wedge,new T.CylinderGeometry(.019,.019,.003,24),0xb82e1c,r*Math.sin(a),.026,r*Math.cos(a))
   if(i===unit.left-1)wedge.name='slice'
 }
}
function iceCup(g,unit){
 const c=iceColors[-unit.id-22]
 const cup=mesh(g,new T.CylinderGeometry(.048,.034,.103,64),0xfffbea,0,.052,0)
 for(let i=0;i<15;i++)mesh(g,new T.CylinderGeometry(.0485,.0345,.103,8,1,true,i*.419,.21),0xce1136,0,.052,0)
 mesh(g,new T.TorusGeometry(.048,.0026,8,48),0xffffff,0,.104,0).rotation.x=Math.PI/2
 mark(g,'rita',.008,.061,.049,.067).rotation.y=.17
 if(!unit.open){mesh(g,new T.CylinderGeometry(.048,.051,.014,48),0xfaf8f4,0,.111,0);return}
 const y=.024*unit.left
 mesh(g,new T.CylinderGeometry(.033+.0036*unit.left,.032,y,40),c,0,y/2+.002,0)
 for(let i=0;i<64;i++){
   const r=.033*Math.sqrt(i/64),a=i*2.4
   oval(g,unit.id===-25?0xfff4cd:c,r*Math.sin(a),y+.012-r*.32,r*Math.cos(a),.01,.009,.01)
 }
 mesh(g,new T.BoxGeometry(.008,.127,.003),0xe82938,-.026,y+.045,0).rotation.z=.28
}

export function handView() {
  const r = new T.WebGLRenderer({ alpha: true, antialias: true }),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(48, 1, 0.012, 2),
    g = new T.Group();
  r.setSize(800, 800, false);
  r.domElement.id = "held-food";
  r.domElement.style.cssText =
    "position:fixed;bottom:0;left:59%;transform:translateX(-50%);width:min(89vh,102vw);height:auto;pointer-events:none;z-index:2";
  document.body.append(r.domElement);
  const sun = new T.DirectionalLight(0xfff3dc, 1.78);
  sun.position.set(-3, 6, 4);
  scene.add(g, sun, new T.HemisphereLight(0xfffaff, 0xb5c6de, 1.75));
  let info, scale, pouch;
  return {
    hide() {
      dispose(g);
      r.domElement.hidden = true;
    },
    show(unit) {
      dispose(g);
      r.domElement.hidden = false;
      info = foodInfo(unit.id);pouch=null;
      const { h, w, d } = info;
      if(info.fountain){
        const j=(-40-unit.id)%10;
        mesh(g,new T.CylinderGeometry(.052,.036,.16,36),taps[j].bg,0,.08,0);
        mesh(g,new T.CylinderGeometry(.053,.053,.007,36),0xfdfbf0,0,.16,0);
        mesh(g,new T.CylinderGeometry(.05,.05,.008,36),unit.open?liquid[j]:0xf5f4e8,0,.166,0);
        if(unit.open&&unit.id<=-50)for(const x of [-.018,.018])mesh(g,new T.BoxGeometry(.023,.018,.023),0xcde5ed,x,.17,.002);
        grip(g,w,d,h);scale=1.23;return
      }
      if(info.coffee){
        mesh(g,new T.CylinderGeometry(.048,.033,.135,48),0x252424,0,.0675,0)
        mark(g,'latte',0,.075,.046,.052)
        mesh(g,new T.CylinderGeometry(.049,.049,.006,48),0xeedac7,0,.135,0)
        if(!unit.open)mesh(g,new T.CylinderGeometry(.047,.052,.015,48),0x141414,0,.145,0)
        else mesh(g,new T.CylinderGeometry(.046,.046,.005,48),0xb37b48,0,.14,0)
        grip(g,w,d,h);scale=1.28;return
      }
      if(info.pizza){carryPizza(g,unit);scale=.72;return}
      if(info.ice){iceCup(g,unit);grip(g,w,d,h);scale=1.28;return}
      if(info.meal){hotMeal(g,unit);grip(g,w,d,h);scale=1.24;return}
      if (info.sub) {
        const roll = new T.Group();
        if (unit.open) {
          for (const layer of sandwich(unit.id)) {
            // Cut from the free end towards the grip, leaving a scalloped edge.
            if (unit.left < 3) {
              const q = layer.geometry,
                p = q.attributes.position,
                edge = unit.left === 2 ? -44 : 28;
              for (let i = 0; i < p.count; i++) {
                const x = p.getX(i),
                  y = p.getY(i),
                  z = p.getZ(i);
                if (x < edge + 12)
                  p.setX(
                    i,
                    Math.max(
                      x,
                      edge +
                        5 * Math.cos(z * 0.19) +
                        3 * Math.sin(y * 0.21) +
                        x * 0.018,
                    ),
                  );
              }
              q.computeVertexNormals();
            }
            roll.add(layer);
          }
        }
        const paper = unit.open ? 0.064 : 0.252;
        mesh(
          roll,
          new RoundedBoxGeometry(paper, 0.109, 0.103, 5, 0.036),
          0xfff5da,
          unit.open ? 0.092 : 0,
          0.055,
          0,
        );
        for (const t of [-1, 1])
          mesh(
            roll,
            new RoundedBoxGeometry(0.004, 0.11, 0.104, 4, 0.036),
            t < 0 ? 0xa3282b : 0x214884,
            (unit.open ? 0.092 : 0) + t * paper * 0.35,
            0.055,
            0,
          );
        roll.rotation.z = -1.18;
        roll.position.set(-0.049, 0.12, 0);
        g.add(roll);
        grip(g, w, d, h);
        scale = 0.91;
        return;
      }
      const product = makePackage(unit.id, unit.open, true);
      if (info.tin && unit.open) {
        // Remove the printed lid and expose the loose contents. Keep a single
        // pouch separate so it can be picked up while the tin stays in hand.
        product.scale.z=.44;
        product.position.z=-.006;
        mesh(product,new T.CylinderGeometry(.033,.033,.003,48),0x99958e,0,.035,.011).rotation.x=Math.PI/2
        mesh(g,new T.TorusGeometry(.033,.00155,8,52),0xf3eee8,0,.035,.006)
        for(let i=0;i<unit.left;i++){
          const a=i*2.4,r=.023*Math.sqrt((unit.left-i)/15)
          const pad=mesh(g,new RoundedBoxGeometry(.022,.010,.005,3,.002),i%2?0xfffaec:0xe8e3da,r*Math.cos(a),.035+r*Math.sin(a),.002+i*.00049)
          pad.rotation.set(.17*Math.sin(a),.26*Math.cos(a),a+1.57)
          pouch=pad
        }
        pouch.userData.rest=pouch.position.clone()
      }else if (unit.open) opened(product, unit.id, info);
      g.add(product);
      grip(g, w, d, h);
      scale = Math.min(1.32, 0.194 / Math.max(w, h));
    },
    draw(time, boat, lift, opening) {
      const { drink, h } = info;
      const bob = Math.sin(time * (boat ? 1.8 : 2.4)) * (boat ? 0.006 : 0.002);
      if(pouch){
        pouch.position.copy(pouch.userData.rest)
        pouch.position.z+=lift*.213
        pouch.position.y+=lift*.074
        pouch.position.x-=lift*.048
        pouch.visible=lift<.96
      }
      if(info.tin)lift=0
      if(info.pizza){
        const piece=g.getObjectByName('slice')
        if(piece)piece.position.set(-.05*lift,.32*lift,.36*lift)
        g.rotation.set(.52+.18*opening,-.1,-.035)
        g.scale.setScalar(scale)
        g.position.set(-.021,-.071+bob,-.51)
        r.render(scene,camera);return
      }
      const angle = 0.27 + 0.38 * opening + (drink ? 1.32 : 0.76) * lift;
      g.scale.setScalar(scale);
      g.rotation.set(
        angle,
        -0.22 + 0.14 * opening,
        -0.09 + 0.12 * opening + 0.08 * lift,
        "YXZ",
      );
      // Bring the lip towards the viewer and keep the forearm below the camera.
      g.position.set(
        0.038 - 0.062 * lift,
        -0.118 + bob + (0.082 - h * scale * 0.16) * lift + 0.019 * opening,
        -0.46 + (0.312 - h * scale * 0.81) * lift,
      );
      r.render(scene, camera);
    },
  };
}
