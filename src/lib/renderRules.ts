export const caseLayouts = ["full", "split", "sequence", "graphic", "spatial", "interactive"] as const;

export function layoutComponent(layout: string): string {
  if (!caseLayouts.includes(layout as (typeof caseLayouts)[number])) throw new Error(`未知版式: ${layout}`);
  return layout;
}

export function cssVariables(issue: any): string {
  return `--ink:${issue.palette.primary};--paper:${issue.palette.secondary};`;
}
