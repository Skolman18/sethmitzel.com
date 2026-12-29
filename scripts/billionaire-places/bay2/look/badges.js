import * as T from "three";
import paths from "./marques.json";

// Keep the same attributes on the parked, moving and breakable versions.
// Trim 14 stores atlas coordinates in the two unused paint channels.
const models = {
  cyber: ["tesla", "CYBERTRUCK"],
  charger: ["dodge", "CHARGER"],
  f150: ["ford", "F-150"],
  f250: ["ford", "F-250 SUPER DUTY"],
  silver: ["chevrolet", "SILVERADO"],
  colorado: ["chevrolet", "COLORADO"],
  malibu: ["chevrolet", "MALIBU"],
  honda: ["honda", "PILOT"],
  tesla: ["tesla", "MODEL S  PLAID"],
  lambo: ["lamborghini", "Huracán"],
  kia: ["kia", "SORENTO"],
  tundra: ["toyota", "TUNDRA"],
  runner: ["toyota", "4RUNNER"],
  deville: ["cadillac", "DeVille"],
  escalade: ["cadillac", "ESCALADE"],
  explorer: ["ford", "EXPLORER"],
  grandam: ["pontiac", "GRAND AM"],
  ram: ["ram", "RAM 1500"],
  subaru: ["subaru", "OUTBACK"],
};
const makes = [...new Set(Object.values(models).map((m) => m[0]))];
let atlas;
function decals() {
  if (atlas) return atlas;
  const page = document.createElement("canvas");
  page.width = page.height = 2048;
  const c = page.getContext("2d");
  makes.forEach((name, i) => {
    c.save();
    c.translate(128 + (i % 8) * 256, 128 + Math.floor(i / 8) * 256);
    c.scale(9.8, 9.8);
    c.translate(-12, -12);
    function oval(a, b, color) {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(12, 12, a, b, 0, 0, 7);
      c.fill();
    }
    if (["ford", "subaru", "toyota"].includes(name))
      oval(
        11.8,
        name === "ford" ? 4.6 : name === "toyota" ? 8 : 5.9,
        name === "toyota" ? "#101317" : "#052f78",
      );
    if (name === "pontiac") {
      c.fillStyle = "#c50922";
      const arrow = new Path2D("M4 1H20L12 23Z");
      c.fill(arrow);
      c.strokeStyle = "white";
      c.lineWidth = 0.9;
      c.stroke(arrow);
      oval(1.7, 0.8, "white");
    } else if (name === "dodge") {
      c.fillStyle = "#ed1522";
      c.fill(new Path2D("M1 21L11 3H16L6 21ZM8 21L18 3H23L13 21Z"));
    } else {
      const p = new Path2D(paths[name]);
      c.fillStyle = ["chevrolet", "lamborghini"].includes(name)
        ? "#ffc245"
        : "#f8fbff";
      c.shadowColor = "#0a1019";
      c.shadowBlur = 4;
      c.strokeStyle = "#131820";
      c.lineWidth = 0.31;
      c.stroke(p);
      c.fill(p, "evenodd");
    }
    c.restore();
  });
  Object.values(models).forEach(([, text], i) => {
    c.save();
    c.translate(256 + (i % 4) * 512, 640 + 256 * Math.floor(i / 4));
    c.font = "900 112px Arial";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.scale(470 / c.measureText(text).width, 1.55);
    c.strokeStyle = "#121519";
    c.lineWidth = 6;
    c.strokeText(text, 0, 5);
    c.fillStyle = "#f3f5fe";
    c.fillText(text, 0, 5);
    c.restore();
  });
  atlas = new T.CanvasTexture(page);
  atlas.colorSpace = T.SRGBColorSpace;
  atlas.anisotropy = 4;
  return atlas;
}
export function paintBadges(shader) {
  shader.uniforms.marks = { value: decals() };
  shader.fragmentShader =
    "uniform sampler2D marks;\n" +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
 if(abs(vI-14.)<.1){
  vec4 printColor=texture2D(marks,vColor.xy);
  if(printColor.a<.35)discard;
  diffuseColor.rgb=printColor.rgb;
 }`,
    );
}
export function badge(n, finish, y, z, w, rear = false, word = false, h = w) {
  const col = word ? 4 : 8,
    i = word ? Object.keys(models).indexOf(n) : makes.indexOf(models[n][0]);
  const q = new T.PlaneGeometry(w, h);
  if (!rear) q.rotateY(Math.PI);
  q.translate(0, y, z);
  const uv = q.attributes.uv.clone();
  finish(q, "#fff", 14, rear ? 12 : 3);
  for (let j = 0; j < 4; j++)
    q.attributes.color.setXYZ(
      j,
      ((i % col) + 0.006 + 0.988 * uv.getX(j)) / col,
      1 -
        (Math.floor(i / col) +
          (word ? 2 : 0) +
          0.006 +
          0.988 * (1 - uv.getY(j))) /
          8,
      0,
    );
}
