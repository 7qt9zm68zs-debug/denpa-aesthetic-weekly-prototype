export type SourceRecord = {
  id: string;
  author: string;
  project: string;
  opened: boolean;
  visualSeen: boolean;
  copyrightStatus: string;
  verificationStatus: string;
};

export function assertSources(sourceIds: string[], sources: SourceRecord[], allowPending = false): void {
  const ids = new Set(sources.map((source) => source.id));
  for (const id of sourceIds) if (!ids.has(id)) throw new Error(`缺少来源记录: ${id}`);

  for (const source of sources) {
    if (!source.opened || !source.visualSeen) throw new Error(`来源未实际打开或未看到视觉: ${source.id}`);
    if (!allowPending && source.verificationStatus !== "verified") throw new Error(`正式来源未核验: ${source.id}`);
    if (source.copyrightStatus === "unknown") throw new Error(`版权状态不明: ${source.id}`);
  }
}
