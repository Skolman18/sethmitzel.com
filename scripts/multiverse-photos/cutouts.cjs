// Offline asset compiler. Serve only the downloaded models and cached
// licensed sources on loopback. No photo or model calls from the site.
const { chromium } = require("playwright"),
  sharp = require("sharp"),
  fs = require("fs"),
  http = require("http");
const crops = {
  "00-0036322": [95, 5, 420],
  "00-0039577": [144, 55, 304],
  "00-0039732": [0, 10, 323],
  "00-0026498": [52, 4, 334],
  "00-0036264": [62, 8, 306],
};
// Manual outline corrections for backgrounds that include other people.
const outlines = {
  "00-0036322":
    "M25 216L20 163L0 133L0 106Q6 89 18 90L55 92L67 86Q54 12 113 11Q155 12 158 64L164 69L151 98L154 102L178 105Q195 114 193 150L183 155L199 216L164 216L157 205L149 204L148 184L131 216Z",
  "00-0039577":
    "M0 102L12 92L64 103L77 100L62 92L64 44Q79 5 110 6Q151 5 161 55L156 86L178 81L178 87L154 93L145 109L128 117L169 132Q212 140 209 182L216 173L216 216L0 216Z",
  "00-0036264":
    "M33 216L37 165L36 139Q39 121 74 120L65 119L57 90L70 87L64 73L58 64L66 60Q79 15 116 23Q168 28 153 96L136 105L136 117L162 128Q207 126 203 174L200 216Z",
  "00-0026498":
    "M30 216Q34 180 71 168L94 151L85 119L65 104L64 61Q64 22 105 22Q157 18 153 78L155 113L185 130L196 149L216 156L216 216Z",
};
const server = http.createServer((req, res) => {
  const path = req.url.slice(1) || "index";
  if (path === "index") return res.end("<html></html>");
  if (
    !/^(?:[\w.-]+\.source|\w+\.tflite|node_modules\/@mediapipe\/tasks-vision\/(?:wasm\/)?[\w.]+)$/.test(
      path,
    ) ||
    !fs.existsSync(path)
  ) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader(
    "content-type",
    path.endsWith(".js") || path.endsWith(".mjs")
      ? "text/javascript"
      : path.endsWith(".wasm")
        ? "application/wasm"
        : "application/octet-stream",
  );
  fs.createReadStream(path).pipe(res);
});
server.listen(0, "127.0.0.1", async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  });
  try {
    const page = await browser.newPage();
    await page.goto("http://127.0.0.1:" + server.address().port);
    await page.evaluate(async () => {
      const root = "/node_modules/@mediapipe/tasks-vision/";
      const { FilesetResolver, ImageSegmenter, FaceDetector } = await import(
        root + "vision_bundle.mjs"
      );
      const vision = await FilesetResolver.forVisionTasks(root + "wasm");
      const models = async (path) => ({
        baseOptions: {
          modelAssetBuffer: new Uint8Array(
            await (await fetch(path)).arrayBuffer(),
          ),
        },
        runningMode: "IMAGE",
      });
      window.segmenter = await ImageSegmenter.createFromOptions(vision, {
        ...(await models("selfie.tflite")),
        outputConfidenceMasks: true,
      });
      window.detector = await FaceDetector.createFromOptions(vision, {
        ...(await models("face.tflite")),
        minDetectionConfidence: 0.52,
      });
    });
    fs.mkdirSync("cards", { recursive: true });
    const processed = fs.existsSync("checked.json")
      ? JSON.parse(fs.readFileSync("checked.json"))
      : {};
    let n = 0;
    for (const id of Object.keys(JSON.parse(fs.readFileSync("sources.json")))) {
      if ((processed[id] && !outlines[id]) || !fs.existsSync(id + ".source"))
        continue;
      try {
        const result = await page.evaluate(
          async ([id, crop, outline]) => {
            const photo = await createImageBitmap(
              await (await fetch(id + ".source")).blob(),
            );
            const canvas = document.createElement("canvas");
            canvas.width = canvas.height = 320;
            const ctx = canvas.getContext("2d");
            if (crop)
              ctx.drawImage(
                photo,
                crop[0],
                crop[1],
                crop[2],
                crop[2],
                0,
                0,
                320,
                320,
              );
            else {
              const faces = window.detector.detect(photo).detections;
              if (faces.length !== 1) return { skip: "faces " + faces.length };
              const {
                originX: x,
                originY: y,
                width: w,
                height: h,
              } = faces[0].boundingBox;
              if (w < 44 || w < photo.width * 0.12) return { skip: "small" };
              const side = 2.48 * w;
              const top = Math.max(y - 0.56 * h, -0.04 * side);
              ctx.drawImage(
                photo,
                x + w / 2 - side / 2,
                top,
                side,
                side,
                0,
                0,
                320,
                320,
              );
            }
            photo.close();
            const mask = window.segmenter.segment(canvas);
            const pixels = ctx.getImageData(0, 0, 320, 320),
              alpha = mask.confidenceMasks[0].getAsFloat32Array();
            let coverage = 0;
            for (let i = 0; i < alpha.length; i++) {
              const j = i * 4 + 3;
              pixels.data[j] *= Math.min(
                1,
                Math.max(0, (alpha[i] - 0.39) * 4.8),
              );
              if (pixels.data[j] > 128) coverage++;
            }
            mask.close();
            if (
              coverage < 23500 ||
              coverage > 94000 ||
              pixels.data[(135 * 320 + 160) * 4 + 3] < 150
            )
              return { skip: "mask" };
            if (outline) {
              ctx.globalCompositeOperation = "destination-in";
              ctx.scale(320 / 216, 320 / 216);
              ctx.fill(new Path2D(outline));
            } else ctx.putImageData(pixels, 0, 0);
            return { png: canvas.toDataURL().split(",")[1] };
          },
          [id, crops[id], outlines[id]],
        );
        if (result.png) {
          await sharp(Buffer.from(result.png, "base64"))
            .resize(216)
            .png({ palette: true, quality: 90, effort: 3 })
            .toFile("cards/" + id + ".png");
          processed[id] = "ok";
        } else processed[id] = result.skip;
        if (++n % 15 === 0) {
          fs.writeFileSync("checked.json", JSON.stringify(processed));
          console.log(n, id, fs.readdirSync("cards").length);
        }
      } catch (e) {
        console.log(e.message.slice(0, 200));
      }
    }
    fs.writeFileSync("checked.json", JSON.stringify(processed));
  } finally {
    await browser.close();
    server.close();
  }
});
