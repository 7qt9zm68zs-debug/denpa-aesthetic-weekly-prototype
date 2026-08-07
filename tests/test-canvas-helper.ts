import sharp from "sharp";

export async function createCanvas(): Promise<Buffer> {
  const width = 24;
  const height = 24;
  const data = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 3;
      data[offset] = x < width / 2 ? 220 : 30;
      data[offset + 1] = y < height / 2 ? 80 : 180;
      data[offset + 2] = x < width / 2 ? 40 : 220;
    }
  }
  return sharp(data, { raw: { width, height, channels: 3 } }).png().toBuffer();
}
