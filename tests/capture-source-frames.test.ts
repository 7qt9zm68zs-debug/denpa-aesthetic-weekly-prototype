import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { execFile as execFileCallback } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";

const execFile = promisify(execFileCallback);

test("image-download stores the source image itself rather than a webpage screenshot", async () => {
  const image = await sharp({ create: { width: 37, height: 23, channels: 3, background: "#c33a20" } }).png().toBuffer();
  const server = createServer((request, response) => {
    if (request.url === "/image.png") {
      response.writeHead(200, { "content-type": "image/png", "content-length": image.length });
      response.end(image);
      return;
    }
    response.writeHead(404, { "content-type": "text/html" });
    response.end("<h1>not an image</h1>");
  });
  const directory = await mkdtemp(resolve(tmpdir(), "denpa-capture-"));
  await new Promise<void>((resolvePromise) => server.listen(0, "127.0.0.1", () => resolvePromise()));
  const address = server.address();
  const origin = `http://127.0.0.1:${typeof address === "object" && address ? address.port : 0}`;
  try {
    await writeFile(resolve(directory, "capture-plan.json"), JSON.stringify([{
      id: "sample-image", kind: "image-download", file: "sample-image.png", imageUrl: `${origin}/image.png`, sourcePage: `${origin}/project`
    }]));
    await execFile(process.execPath, [resolve(import.meta.dirname, "..", "scripts", "capture-source-frames.mjs"), "--issue", directory]);
    const artifacts = JSON.parse(await readFile(resolve(directory, "capture-artifacts.json"), "utf8"));
    assert.deepEqual(artifacts.artifacts.map((item: { captureKind: string; localPath: string }) => ({ captureKind: item.captureKind, localPath: item.localPath })), [{ captureKind: "image-download", localPath: "assets/originals/sample-image.png" }]);
    const metadata = await sharp(resolve(directory, "assets", "originals", "sample-image.png")).metadata();
    assert.equal(metadata.width, 37);
    assert.equal(metadata.height, 23);
  } finally {
    await new Promise<void>((resolvePromise, reject) => server.close((error) => error ? reject(error) : resolvePromise()));
    await rm(directory, { recursive: true, force: true });
  }
});
