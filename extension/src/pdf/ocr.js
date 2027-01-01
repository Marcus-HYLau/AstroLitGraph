import Tesseract from "../../vendor/ocr/tesseract.esm.min.js";
const base = new URL("../../vendor/ocr/", import.meta.url).href;
export function createReader() {
  return Tesseract.createWorker("eng", 1, {
    workerBlobURL: false,
    workerPath: base + "worker.min.js",
    corePath: base + "tesseract-core-simd-lstm.wasm.js",
    langPath: base.slice(0, -1),
    cacheMethod: "none",
  });
}
export async function scanPage(reader, page) {
  const vp = page.getViewport({ scale: 1 });
  const scale = Math.min(
    (page.pageNumber === 1 ? 1850 : 1450) / vp.width,
    Math.sqrt(5500000 / (vp.width * vp.height)),
  );
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  try {
    await page.render({ canvasContext: canvas.getContext("2d"), viewport })
      .promise;
    const { data } = await reader.recognize(canvas);
    return data.text;
  } finally {
    canvas.width = canvas.height = 0;
  }
}
