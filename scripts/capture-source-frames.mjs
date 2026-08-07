import { mkdir, readFile, writeFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
import sharp from "sharp";
import { fail, issueArg } from "./common.mjs";
import { launchBrowser } from "./launch-browser.mjs";

const imageContentTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/svg+xml", "image/gif", "image/avif"]);
const formalKinds = new Set(["image-download", "image-element", "video-frame"]);

function assertPlanItem(item, index) {
  if (!item || typeof item !== "object") throw new Error(`Capture plan item ${index} must be an object`);
  if (typeof item.id !== "string" || !item.id.trim()) throw new Error(`Capture plan item ${index} needs an id`);
  if (!formalKinds.has(item.kind) && item.kind !== "page-evidence") throw new Error(`Capture plan item ${item.id} has an unsupported kind: ${item.kind}`);
  if (typeof item.file !== "string" || !item.file.trim() || /[\\/]/.test(item.file)) throw new Error(`Capture plan item ${item.id} needs a bare output filename`);
  if (!/\.((png)|(jpe?g)|(webp)|(avif)|(gif)|(svg))$/i.test(extname(item.file))) throw new Error(`Capture plan item ${item.id} needs an image filename`);
  const pageUrl = item.sourcePage ?? item.url;
  if (typeof pageUrl !== "string") throw new Error(`Capture plan item ${item.id} needs sourcePage or url`);
  new URL(pageUrl);
  if (item.kind === "image-download") {
    if (typeof item.imageUrl !== "string") throw new Error(`Image download ${item.id} needs imageUrl`);
    new URL(item.imageUrl);
  }
  if (item.kind === "image-element") {
    if (typeof item.url !== "string" || typeof item.selector !== "string" || !item.selector.trim()) throw new Error(`Image element ${item.id} needs url and selector`);
    new URL(item.url);
  }
  if (item.kind === "video-frame") {
    if (typeof item.videoUrl !== "string" || !Number.isFinite(item.frameTimeSeconds) || item.frameTimeSeconds < 0) throw new Error(`Video frame ${item.id} needs videoUrl and non-negative frameTimeSeconds`);
    new URL(item.videoUrl);
  }
}

async function writeDecodedImage(target, buffer, id) {
  const metadata = await sharp(buffer, { failOn: "error" }).metadata();
  if (!metadata.width || !metadata.height) throw new Error(`Downloaded image cannot be decoded: ${id}`);
  await writeFile(target, buffer);
  return { width: metadata.width, height: metadata.height, mediaType: metadata.format ? `image/${metadata.format === "jpg" ? "jpeg" : metadata.format}` : undefined };
}

async function downloadImage(item, target) {
  const response = await fetch(item.imageUrl, { headers: { accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8" }, redirect: "follow" });
  if (!response.ok) throw new Error(`Image request failed with ${response.status}`);
  const contentType = response.headers.get("content-type")?.split(";", 1)[0].toLowerCase();
  if (!contentType || !imageContentTypes.has(contentType)) throw new Error(`Image request returned ${contentType ?? "no content type"}, not an image`);
  const buffer = Buffer.from(await response.arrayBuffer());
  const decoded = await writeDecodedImage(target, buffer, item.id);
  return { ...decoded, sourceMediaUrl: response.url || item.imageUrl, captureMethod: "direct original image download" };
}

async function openPage(browser, item) {
  const context = await browser.newContext({ viewport: item.viewport ?? { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.goto(item.url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(item.waitMs ?? 1200);
  return { context, page };
}

async function captureImageElement(browser, item, target) {
  const { context, page } = await openPage(browser, item);
  try {
    const locator = page.locator(item.selector).first();
    await locator.waitFor({ state: "visible", timeout: 20000 });
    const details = await locator.evaluate(async (element) => {
      const tag = element.tagName.toLowerCase();
      if (tag === "img") {
        const image = element;
        if (!image.complete || image.naturalWidth < 1 || image.naturalHeight < 1) await image.decode();
        if (image.naturalWidth < 1 || image.naturalHeight < 1) throw new Error("selected image has no decoded pixels");
        return { tag, sourceMediaUrl: image.currentSrc || image.src, naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight };
      }
      if (tag === "svg" || tag === "canvas") {
        const rect = element.getBoundingClientRect();
        if (rect.width < 32 || rect.height < 32) throw new Error("selected visual element is too small");
        return { tag, sourceMediaUrl: location.href, naturalWidth: Math.round(rect.width), naturalHeight: Math.round(rect.height) };
      }
      throw new Error(`selector resolved to ${tag}, not img, svg, or canvas`);
    });
    await locator.screenshot({ path: target, type: "png", animations: "disabled" });
    const metadata = await sharp(target, { failOn: "error" }).metadata();
    if (!metadata.width || !metadata.height) throw new Error("element crop did not decode as an image");
    return { width: metadata.width, height: metadata.height, mediaType: "image/png", sourceMediaUrl: details.sourceMediaUrl, captureMethod: `visible ${details.tag} element crop` };
  } finally {
    await context.close();
  }
}

async function captureVideoFrame(browser, item, target) {
  const context = await browser.newContext({ viewport: item.viewport ?? { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  try {
    await page.setContent(`<!doctype html><style>html,body{margin:0;background:#000}video{display:block;width:100vw;height:100vh;object-fit:contain}</style><video id="capture" muted playsinline preload="auto" src="${item.videoUrl.replaceAll("&", "&amp;").replaceAll('"', "&quot;")}"></video>`);
    const video = page.locator("#capture");
    const details = await video.evaluate(async (element, timestamp) => {
      const media = element;
      await new Promise((resolvePromise, reject) => {
        const timeout = setTimeout(() => reject(new Error("video did not load")), 30000);
        const done = () => { clearTimeout(timeout); resolvePromise(); };
        media.addEventListener("loadeddata", done, { once: true });
        media.addEventListener("error", () => { clearTimeout(timeout); reject(new Error(`video error ${media.error?.code ?? "unknown"}`)); }, { once: true });
        media.load();
      });
      await new Promise((resolvePromise, reject) => {
        const timeout = setTimeout(() => reject(new Error("video did not seek")), 30000);
        media.addEventListener("seeked", () => { clearTimeout(timeout); resolvePromise(); }, { once: true });
        media.currentTime = timestamp;
      });
      if (media.videoWidth < 1 || media.videoHeight < 1) throw new Error("video has no decoded frame");
      return { width: media.videoWidth, height: media.videoHeight, sourceMediaUrl: media.currentSrc || media.src, currentTime: media.currentTime };
    }, item.frameTimeSeconds);
    await video.screenshot({ path: target, type: "png", animations: "disabled" });
    const metadata = await sharp(target, { failOn: "error" }).metadata();
    if (!metadata.width || !metadata.height) throw new Error("video frame did not decode as an image");
    return { width: metadata.width, height: metadata.height, mediaType: "image/png", sourceMediaUrl: details.sourceMediaUrl, captureMethod: "direct video frame capture", frameTimeSeconds: Number(details.currentTime.toFixed(3)) };
  } finally {
    await context.close();
  }
}

async function capturePageEvidence(browser, item, target) {
  const { context, page } = await openPage(browser, item);
  try {
    if (item.scrollRatio) {
      await page.evaluate((ratio) => scrollTo(0, Math.max(0, document.documentElement.scrollHeight - innerHeight) * ratio), item.scrollRatio);
      await page.waitForTimeout(500);
    }
    await page.screenshot({ path: target, fullPage: false, type: "png" });
    return { captureMethod: "source page evidence screenshot", sourceMediaUrl: item.url ?? item.sourcePage };
  } finally {
    await context.close();
  }
}

try {
  const issueDir = issueArg();
  const plan = JSON.parse(await readFile(resolve(issueDir, "capture-plan.json"), "utf8"));
  if (!Array.isArray(plan)) throw new Error("capture-plan.json must be an array of explicit capture jobs");
  plan.forEach(assertPlanItem);
  const assetDir = resolve(issueDir, "assets", "originals");
  const evidenceDir = resolve(issueDir, "evidence-pages");
  await Promise.all([mkdir(assetDir, { recursive: true }), mkdir(evidenceDir, { recursive: true })]);
  const needsBrowser = plan.some((item) => item.kind !== "image-download");
  const launched = needsBrowser ? await launchBrowser() : null;
  const browser = launched?.browser;
  const label = launched?.label ?? "direct HTTP";
  const artifacts = [];
  const errors = [];
  try {
    for (const item of plan) {
      const target = resolve(item.kind === "page-evidence" ? evidenceDir : assetDir, item.file);
      try {
        let result;
        if (item.kind === "image-download") result = await downloadImage(item, target);
        else if (item.kind === "image-element") result = await captureImageElement(browser, item, target);
        else if (item.kind === "video-frame") result = await captureVideoFrame(browser, item, target);
        else result = await capturePageEvidence(browser, item, target);
        artifacts.push({ id: item.id, captureKind: item.kind, localPath: resolve(issueDir, target).replace(resolve(issueDir) + "\\", "").replaceAll("\\", "/"), sourcePage: item.sourcePage ?? item.url, capturedAt: new Date().toISOString(), ...result });
        console.log(`Captured ${item.kind}: ${item.file}`);
      } catch (error) {
        errors.push({ id: item.id, kind: item.kind, file: item.file, error: error instanceof Error ? error.message : String(error) });
        console.error(`Capture failed ${item.id}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  } finally {
    await browser?.close();
  }
  await writeFile(resolve(issueDir, "capture-artifacts.json"), `${JSON.stringify({ generatedAt: new Date().toISOString(), artifacts }, null, 2)}\n`);
  await writeFile(resolve(issueDir, "capture-errors.json"), `${JSON.stringify(errors, null, 2)}\n`);
  if (errors.length) throw new Error(`${errors.length} source captures failed; see capture-errors.json`);
  console.log(`Source capture complete via ${label}: ${artifacts.length} captures`);
} catch (error) {
  fail(error);
}
