import sharp from "sharp";

function linear(value) {
  const channel = value / 255;
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

function oklch(r8, g8, b8) {
  const r = linear(r8), g = linear(g8), b = linear(b8);
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;
  const l3 = Math.cbrt(l), m3 = Math.cbrt(m), s3 = Math.cbrt(s);
  const L = 0.2104542553 * l3 + 0.793617785 * m3 - 0.0040720468 * s3;
  const a = 1.9779984951 * l3 - 2.428592205 * m3 + 0.4505937099 * s3;
  const bb = 0.0259040371 * l3 + 0.7827717662 * m3 - 0.808675766 * s3;
  const C = Math.sqrt(a * a + bb * bb);
  const H = (Math.atan2(bb, a) * 180 / Math.PI + 360) % 360;
  return { L, C, H };
}

export async function screenshotColorMetrics(buffer) {
  const { data, info } = await sharp(buffer).resize({ width: 180, withoutEnlargement: true }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let sumL = 0, sumL2 = 0, sumC = 0, highChroma = 0, dark = 0, bright = 0;
  const hueBins = Array(12).fill(0);
  const rows = Array(8).fill(null).map(() => ({ l: 0, c: 0, n: 0 }));
  const pixels = info.width * info.height;
  for (let index = 0; index < data.length; index += info.channels) {
    const { L, C, H } = oklch(data[index], data[index + 1], data[index + 2]);
    sumL += L; sumL2 += L * L; sumC += C;
    if (C > 0.16) highChroma++;
    if (L < 0.08) dark++;
    if (L > 0.96) bright++;
    if (C > 0.03) hueBins[Math.min(11, Math.floor(H / 30))]++;
    const pixel = index / info.channels;
    const y = Math.floor(pixel / info.width);
    const band = Math.min(7, Math.floor(y / info.height * 8));
    rows[band].l += L; rows[band].c += C; rows[band].n++;
  }
  const meanL = sumL / pixels;
  const activeHueBins = hueBins.filter((count) => count / pixels > 0.015).length;
  return {
    sampleSize: pixels,
    meanLightness: Number(meanL.toFixed(4)),
    lightnessStdDev: Number(Math.sqrt(Math.max(0, sumL2 / pixels - meanL * meanL)).toFixed(4)),
    meanChroma: Number((sumC / pixels).toFixed(4)),
    highChromaShare: Number((highChroma / pixels).toFixed(4)),
    clippedDarkShare: Number((dark / pixels).toFixed(4)),
    clippedBrightShare: Number((bright / pixels).toFixed(4)),
    activeHueBins,
    verticalSequence: rows.map((row) => ({ lightness: Number((row.l / row.n).toFixed(4)), chroma: Number((row.c / row.n).toFixed(4)) }))
  };
}
