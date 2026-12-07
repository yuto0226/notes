export type CvssSeverity = 'none' | 'low' | 'medium' | 'high' | 'critical'

export type Cvss = {
  vector: string
  score: number
}

// A v3.0/v3.1/v4.0 vector string is prefixed with its version
// (`CVSS:3.1/AV:N/...`). A v2 vector carries no prefix at all
// (`AV:N/AC:L/Au:N/...`), so a missing prefix means v2.
export function getCvssVersion(vector: string): string {
  return vector.match(/^CVSS:(\d+\.\d+)\//)?.[1] ?? '2.0'
}

// Qualitative severity ratings are defined per specification version, so the
// score alone is not enough to label an entry. v3.0, v3.1 and v4.0 share one
// scale; v2 uses a coarser three-band scale with no Critical rating.
export function getCvssSeverity(cvss: Cvss): CvssSeverity {
  const { score } = cvss
  if (getCvssVersion(cvss.vector).startsWith('2')) {
    if (score >= 7.0) return 'high'
    if (score >= 4.0) return 'medium'
    return 'low'
  }
  if (score >= 9.0) return 'critical'
  if (score >= 7.0) return 'high'
  if (score >= 4.0) return 'medium'
  if (score > 0.0) return 'low'
  return 'none'
}

export function formatCvss(cvss: Cvss): string {
  return `CVSS ${getCvssVersion(cvss.vector)} ${cvss.score.toFixed(1)}`
}
