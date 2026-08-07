import { existsSync } from "node:fs";
import { resolve, sep } from "node:path";

export function resolveLocalAsset(issueDir: string, asset: string): string {
  if (/^https?:\/\//i.test(asset)) throw new Error(`禁止热链素材: ${asset}`);
  const root = resolve(issueDir, "assets");
  const target = resolve(issueDir, asset);
  if (target !== root && !target.startsWith(`${root}${sep}`)) throw new Error(`素材必须位于 issue/assets: ${asset}`);
  if (!existsSync(target)) throw new Error(`本地素材不存在: ${target}`);
  return target;
}

export function assertAlt(alt: unknown, label: string): void {
  if (typeof alt !== "string" || alt.trim().length < 5) throw new Error(`${label} 缺少有效 alt`);
}
