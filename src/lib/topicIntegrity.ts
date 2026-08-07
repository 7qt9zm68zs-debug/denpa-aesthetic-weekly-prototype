export type IntegrityAsset = { id: string; workId?: string; localPath: string; sha256: string; perceptualHash: string; creator: string; workTitle: string; year: string | number };
export type IntegrityWork = { id: string; creator: string; title: string; year: string | number };
export type IntegrityProposal = { id: string; previewAssetIds: string[] };

export function checkAssetBinding(asset: IntegrityAsset, work: IntegrityWork | undefined, siblings: IntegrityAsset[] = []) {
  if (!asset.workId || !work) throw new Error(`${asset.id}: missing canonical Work`);
  if (/(^|[\\/])(sample|placeholder|fixture|generated|system-assets)([._\\/]|$)/i.test(asset.localPath)) throw new Error(`${asset.id}: formal placeholder asset is forbidden`);
  if (asset.creator !== work.creator || asset.workTitle !== work.title || String(asset.year) !== String(work.year)) throw new Error(`${asset.id}: metadata diverges from Work ${work.id}`);
  if (siblings.some((item) => item.id !== asset.id && item.localPath === asset.localPath && item.workId !== asset.workId)) throw new Error(`${asset.id}: localPath bound to multiple Work IDs`);
  if (siblings.some((item) => item.id !== asset.id && item.sha256 === asset.sha256 && item.workId !== asset.workId)) throw new Error(`${asset.id}: SHA-256 bound to multiple Work IDs`);
  return true;
}

export function checkProposalDiversity(proposal: IntegrityProposal, assets: Map<string, IntegrityAsset>, works: Map<string, IntegrityWork>) {
  const workIds = new Set<string>();
  const creators = new Set<string>();
  const counts = new Map<string, number>();
  for (const id of proposal.previewAssetIds) {
    const asset = assets.get(id);
    if (!asset) throw new Error(`${proposal.id}: unknown asset ${id}`);
    const work = works.get(asset.workId ?? "");
    if (!work) throw new Error(`${proposal.id}: unknown Work ${asset.workId}`);
    workIds.add(work.id);
    creators.add(work.creator);
    counts.set(work.id, (counts.get(work.id) ?? 0) + 1);
  }
  if (workIds.size < 6 || workIds.size > 9) throw new Error(`${proposal.id}: uniqueWorkCount must be 6-9`);
  if (creators.size < 4) throw new Error(`${proposal.id}: uniqueCreatorCount must be >=4`);
  if ([...counts.values()].some((count) => count > 2)) throw new Error(`${proposal.id}: a Work exceeds 2 preview assets`);
  return { workIds, creators };
}

export function checkFormalImageStyle(css: string) {
  if (/img[^{}]*\{[^}]*filter\s*:\s*(?!none\b)[^;}]+/is.test(css)) throw new Error("formal image CSS filter must be none");
  if (/img[^{}]*\{[^}]*mix-blend-mode\s*:\s*(?!normal\b)[^;}]+/is.test(css)) throw new Error("formal image CSS mix-blend-mode must be normal");
  if (/img[^{}]*\{[^}]*opacity\s*:\s*(?!1(?:\.0+)?\b)[^;}]+/is.test(css)) throw new Error("formal image CSS opacity must be 1");
  return true;
}

export function checkWorkOverlap(left: Set<string>, right: Set<string>) {
  const repeated = [...left].filter((id) => right.has(id));
  if (repeated.length) throw new Error(`Work reuse across topic directions is forbidden: ${repeated.join(", ")}`);
  return 0;
}

export function checkAssetOverlap(left: Set<string>, right: Set<string>) {
  const repeated = [...left].filter((id) => right.has(id));
  if (repeated.length) throw new Error(`Asset reuse across topic directions is forbidden: ${repeated.join(", ")}`);
  return 0;
}

export function checkPerceptualDistance(left: IntegrityAsset, right: IntegrityAsset) {
  if (left.id !== right.id && left.perceptualHash === right.perceptualHash) throw new Error(`${left.id}/${right.id}: perceptual hashes are reused across topic directions`);
  return true;
}
