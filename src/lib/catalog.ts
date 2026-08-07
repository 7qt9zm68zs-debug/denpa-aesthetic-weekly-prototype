export function catalogEntry(issue: any, outputName: string, history: any = {}) {
  return {
    issueNumber: issue.issueNumber,
    theme: issue.theme,
    slug: issue.slug,
    date: issue.createdAt.slice(0, 10),
    cases: (history.works ?? []).map((item: any) => item.title ?? item.workId),
    authors: [...new Set((history.works ?? []).map((item: any) => item.creator).filter(Boolean))],
    sources: issue.sourceIds,
    palette: issue.palette,
    displayTypeface: issue.typography.display,
    publicationMode: issue.publicationMode,
    qa: "passed",
    preview: `issues/${outputName}/preview-desktop.png`,
    normalizedThemeId: history.themeMeta?.normalizedThemeId ?? issue.slug,
    themeAliases: history.themeMeta?.aliases ?? [],
    works: history.works ?? [],
    assetHashes: history.assetManifest?.assets?.map((asset: any) => asset.sha256).filter(Boolean) ?? [],
    imagePerceptualHashes: history.assetManifest?.assets?.map((asset: any) => asset.perceptualHash).filter(Boolean) ?? []
    ,assetSourcePaths: history.assetManifest?.assets?.map((asset: any) => asset.sourcePagePath ?? asset.sourcePage ?? asset.originalUrl).filter(Boolean) ?? []
    ,assetSourceDomains: history.assetManifest?.assets?.map((asset: any) => asset.sourceDomain).filter(Boolean) ?? []
  };
}
