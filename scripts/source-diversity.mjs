export function sourceFingerprint(url) {
  try {
    const parsed = new URL(url);
    const path = parsed.pathname.replace(/\/+/g, "/").replace(/\/$/, "") || "/";
    return `${parsed.hostname.toLowerCase()}${path.toLowerCase()}`;
  } catch { return String(url ?? "").trim().toLowerCase(); }
}

export function sourceDomain(url) {
  try { return new URL(url).hostname.toLowerCase(); } catch { return "unknown"; }
}

export function sourceDiversity(assets) {
  const domains = new Map(); const paths = new Map();
  for (const asset of assets) {
    const domain = sourceDomain(asset.sourcePage || asset.originalUrl);
    const path = sourceFingerprint(asset.sourcePage || asset.originalUrl);
    domains.set(domain, (domains.get(domain) ?? 0) + 1);
    paths.set(path, (paths.get(path) ?? 0) + 1);
  }
  const total = Math.max(1, assets.length);
  const maxDomainShare = Math.max(...domains.values(), 0) / total;
  const maxPathShare = Math.max(...paths.values(), 0) / total;
  return { domains, paths, distinctDomains: domains.size, distinctPaths: paths.size, maxDomainShare, maxPathShare };
}

export function assertSourceDiversity(assets, { minDomains = 3, maxDomainShare = 0.75, maxPathShare = 0.5 } = {}) {
  const report = sourceDiversity(assets);
  if (assets.length >= 8 && report.distinctDomains < minDomains) throw new Error(`source diversity requires at least ${minDomains} domains`);
  if (report.maxDomainShare > maxDomainShare) throw new Error(`one source domain supplies ${(report.maxDomainShare * 100).toFixed(0)}% of assets`);
  if (report.maxPathShare > maxPathShare) throw new Error(`one source page supplies ${(report.maxPathShare * 100).toFixed(0)}% of assets`);
  return report;
}
