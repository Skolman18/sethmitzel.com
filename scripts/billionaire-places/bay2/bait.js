import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

function texture(w, h, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext("2d"), w, h);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
const label = texture(768, 240, (c, w, h) => {
  c.fillStyle = "#124532";
  c.fillRect(0, 0, w, h);
  c.strokeStyle = "#edd18a";
  c.lineWidth = 6;
  c.strokeRect(10, 10, w - 20, h - 20);
  c.textAlign = "center";
  c.fillStyle = "#f7d16c";
  c.font = "bold 36px sans-serif";
  c.fillText("S I B L E Y   B A Y    •    L I V E   B A I T", 384, 58);
  c.fillStyle = "#fffbed";
  c.font = "bold italic 76px Georgia,serif";
  c.fillText("Nightcrawlers", 384, 144);
  c.font = "bold 31px sans-serif";
  c.fillText("12 COUNT     /     KEEP REFRIGERATED", 384, 206);
});
export function baitThumbnail() {
  const span = document.createElement("span");
  span.style.cssText =
    "width:36px;height:20px;border:3px solid #efefec;flex:none;background:center/contain no-repeat #124532 url(" +
    label.image.toDataURL() +
    ")";
  return span;
}
function randomStream() {
  let n = 4723;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}
const foam = texture(512, 512, (c, w, h) => {
  const rnd = randomStream();
  c.fillStyle = "#e7e6df";
  c.fillRect(0, 0, w, h);
  for (let j = 0; j < 9500; j++) {
    const v = 226 + Math.floor(30 * rnd());
    c.fillStyle = "rgb(" + v + "," + v + "," + (v - 4) + ")";
    c.beginPath();
    c.arc(rnd() * w, rnd() * h, 2 + 4 * rnd(), 0, 7);
    c.fill();
  }
});
export function baitBox() {
  const block = (w, h, d, y) =>
    new RoundedBoxGeometry(w, h, d, 2, 0.004).translate(0, y, 0);
  const parts = [
    block(0.172, 0.066, 0.133, 0.033),
    new T.PlaneGeometry(0.142, 0.044)
      .toNonIndexed()
      .translate(0, 0.034, 0.0666),
    block(0.179, 0.014, 0.14, 0.073),
    new T.PlaneGeometry(0.145, 0.046)
      .toNonIndexed()
      .rotateX(-Math.PI / 2)
      .translate(0, 0.0801, 0),
  ];
  const white = () =>
    new T.MeshStandardMaterial({
      map: foam,
      bumpMap: foam,
      bumpScale: 0.0004,
      roughness: 1,
    });
  const sticker = () => new T.MeshBasicMaterial({ map: label });
  return [
    mergeGeometries(parts, true),
    [white(), sticker(), white(), sticker()],
  ];
}
export function showBait(model, pivot, dialog, draw) {
  pivot.rotation.x = 0.45;
  const contents = new T.Group();
  contents.visible = false;
  model.add(contents);
  const rnd = randomStream();
  const add = (g, m, x, y, z) => {
    const obj = new T.Mesh(g, m);
    obj.position.set(x, y, z);
    contents.add(obj);
  };
  const soil = new T.MeshStandardMaterial({ color: 0x382519 });
  add(new RoundedBoxGeometry(0.153, 0.002, 0.113, 2, 0.001), soil, 0, 0.066, 0);
  const crumbs = new T.InstancedMesh(
    new T.DodecahedronGeometry(0.0021),
    new T.MeshStandardMaterial(),
    1250,
  );
  contents.add(crumbs);
  const piece = new T.Object3D();
  for (let i = 0; i < crumbs.count; i++) {
    piece.position.set(
      (rnd() - 0.5) * 0.148,
      0.067 + rnd() * 0.002,
      (rnd() - 0.5) * 0.108,
    );
    piece.scale.setScalar(0.4 + rnd() * 1.05);
    piece.updateMatrix();
    crumbs.setMatrixAt(i, piece.matrix);
    crumbs.setColorAt(i, new T.Color([0x382519, 0x614434, 0x211612][i % 3]));
  }
  dialog.addEventListener("close", () => crumbs.dispose(), { once: true });
  // Uneven arcs emerge through the soil at different depths.
  for (let j = 0; j < 12; j++) {
    const phase = rnd() * 6.28,
      points = [],
      cx = ((j % 3) - 1) * 0.044 + (rnd() - 0.5) * 0.015,
      cz = (Math.floor(j / 3) - 1.5) * 0.021 + (rnd() - 0.5) * 0.009,
      amplitude = 0.011 + rnd() * 0.01,
      angle = 3 + rnd() * 3,
      rise = 0.007 + rnd() * 0.006;
    for (let k = 0; k <= 16; k++) {
      const t = k / 16,
        a = t * angle + phase;
      points.push(
        new T.Vector3(
          cx + amplitude * Math.sin(a) + 0.004 * Math.sin(a * 2.5),
          0.062 + rise * Math.sin(t * Math.PI) + 0.0018 * Math.cos(a * 3),
          cz + 0.013 * Math.cos(a) + 0.004 * Math.cos(a * 2.2),
        ),
      );
    }
    const path = new T.CatmullRomCurve3(points),
      tube = new T.TubeGeometry(path, 100, 0.003, 10, false);
    const pos = tube.attributes.position,
      colors = [];
    for (let k = 0; k <= 100; k++) {
      const t = k / 100,
        p = path.getPointAt(t),
        band = k >= 24 && k < 34;
      const rad =
        Math.min(1, 0.25 + Math.min(t, 1 - t) * 6) *
        (band ? 1.2 : k % 2 ? 0.945 : 1);
      const col = new T.Color(
        band ? 0xd58970 : j % 2 ? 0x98443b : 0xb76050,
      ).multiplyScalar(k % 2 ? 0.82 : 1);
      for (let a = 0; a <= 10; a++) {
        const n = k * 11 + a,
          v = new T.Vector3()
            .fromBufferAttribute(pos, n)
            .sub(p)
            .multiplyScalar(rad)
            .add(p);
        pos.setXYZ(n, v.x, v.y, v.z);
        colors.push(col.r, col.g, col.b);
      }
    }
    tube.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    tube.computeVertexNormals();
    add(
      tube,
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.32 }),
      0,
      0,
      0,
    );
  }
  const b = document.createElement("button");
  b.textContent = "Open lid";
  b.style.cssText =
    "background:#124532;color:white;border:0;border-radius:10px;padding:12px;font:bold 14px system-ui";
  b.onclick = () => {
    const open = (contents.visible = !contents.visible);
    for (const m of model.children[0].material.slice(2)) m.visible = !open;
    pivot.rotation.set(open ? 1.12 : 0.45, -0.16, 0);
    b.textContent = open ? "Close lid" : "Open lid";
    draw();
  };
  dialog.append(b);
}
