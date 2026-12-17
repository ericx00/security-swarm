import { CATEGORY_NAMES } from './categories.ts'
import type { Finding } from './findings.ts'

/** One issue in the merged report: the same kind of flaw, in the same file, near the same line, from one or more tools. */
export interface Cluster {
  file: string
  line: number
  kind: string
  label: string
  tools: string[]
  findings: Finding[]
}

/** Lines apart that still count as the same issue; tools often point at the source and the sink. */
export const NEAR_LINES = 5

function normalisePath(file: string): string {
  return file.replace(/^file:\/\//, '').replace(/\\/g, '/').replace(/^(\.\/)+/, '').replace(/^\/+/, '')
}

/** What a finding is about: its Benchmark category if it has one, its first CWE if not, else its rule. */
export function kindOf(f: Finding): { kind: string; label: string } {
  const cat = f.categories[0]
  if (cat) return { kind: cat, label: CATEGORY_NAMES[cat] }
  const cwe = f.cwes[0]
  if (cwe) return { kind: `cwe-${cwe}`, label: `CWE-${cwe}` }
  return { kind: `rule:${f.tool}:${f.ruleId}`, label: f.ruleId || 'unclassified' }
}

/**
 * Map each path to one name per file. Tools root paths differently (bench/src/main/java/x/A.java,
 * src/main/java/x/A.java and x/A.java), so two paths name the same file when one ends with the
 * other, folder by folder. Each file gets its longest path as its name.
 */
export function samePaths(paths: string[]): Map<string, string> {
  const parts = [...new Set(paths)].map((p) => p.split('/')).sort((a, b) => b.length - a.length)
  const names: string[][] = []
  const out = new Map<string, string>()
  const endsWith = (long: string[], short: string[]) =>
    short.every((part, i) => long[long.length - short.length + i] === part)
  for (const p of parts) {
    const matches = names.filter((n) => endsWith(n, p))
    // A short path that fits two different longer files is ambiguous, so it stays on its own.
    const name = matches.length === 1 ? matches[0]! : p
    if (name === p) names.push(p)
    out.set(p.join('/'), name.join('/'))
  }
  return out
}

/** Group findings from several tools into issues: same file, same kind of flaw, lines close together. */
export function cluster(findings: Finding[]): Cluster[] {
  const names = samePaths(findings.map((f) => normalisePath(f.file)))
  const groups = new Map<string, Finding[]>()
  for (const f of findings) {
    const key = names.get(normalisePath(f.file))!
    const { kind } = kindOf(f)
    const g = `${key}\u0000${kind}`
    groups.set(g, [...(groups.get(g) ?? []), f])
  }
  const out: Cluster[] = []
  for (const [g, list] of groups) {
    const [key] = g.split('\u0000') as [string]
    list.sort((a, b) => a.line - b.line)
    let current: Finding[] = []
    const flush = () => {
      if (!current.length) return
      const { kind, label } = kindOf(current[0]!)
      out.push({
        file: key,
        line: current[0]!.line,
        kind,
        label,
        tools: [...new Set(current.map((f) => f.tool))].sort(),
        findings: current,
      })
      current = []
    }
    for (const f of list) {
      const last = current[current.length - 1]
      if (last && f.line - last.line > NEAR_LINES) flush()
      current.push(f)
    }
    flush()
  }
  return out.sort((a, b) => b.tools.length - a.tools.length || a.file.localeCompare(b.file) || a.line - b.line)
}

/** A SARIF 2.1.0 log with one result per issue, carrying how many tools agree. */
export function toSarif(clusters: Cluster[], toolCount: number, minAgreement: number) {
  const kept = clusters.filter((c) => c.tools.length >= minAgreement)
  const ruleIds = [...new Set(kept.map((c) => c.kind))].sort()
  return {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [
      {
        tool: {
          driver: {
            name: 'security-swarm',
            informationUri: 'https://github.com/ericx00/security-swarm',
            rules: ruleIds.map((id) => {
              const c = kept.find((k) => k.kind === id)!
              return { id, name: c.label, shortDescription: { text: c.label } }
            }),
          },
        },
        results: kept.map((c) => ({
          ruleId: c.kind,
          ruleIndex: ruleIds.indexOf(c.kind),
          level: c.tools.length >= Math.max(2, Math.ceil(toolCount / 2)) ? 'error' : 'warning',
          message: {
            text: `${c.label}: reported by ${c.tools.length} of ${toolCount} tools (${c.tools.join(', ')}).`,
          },
          locations: [
            {
              physicalLocation: {
                artifactLocation: { uri: c.file },
                region: { startLine: Math.max(1, c.line) },
              },
            },
          ],
          partialFingerprints: { swarmIssue: `${c.file}:${c.kind}:${c.line}` },
          properties: {
            agreement: c.tools.length,
            toolCount,
            tools: c.tools,
            rules: [...new Set(c.findings.map((f) => `${f.tool}:${f.ruleId}`))],
          },
        })),
      },
    ],
  }
}

/** A short Markdown table for a pull request or a job summary. */
export function summary(clusters: Cluster[], tools: string[], minAgreement: number, limit = 25): string {
  const n = tools.length
  const counts = Array.from({ length: n }, (_, i) => clusters.filter((c) => c.tools.length === i + 1).length)
  const lines = [
    `### Security swarm: ${clusters.length} issues from ${n} tools (${tools.join(', ')})`,
    '',
    '| Tools agreeing | Issues |',
    '| --- | ---: |',
    ...counts.map((c, i) => `| ${i + 1} of ${n} | ${c} |`).reverse(),
    '',
  ]
  const shown = clusters.filter((c) => c.tools.length >= Math.max(minAgreement, 2)).slice(0, limit)
  if (shown.length) {
    lines.push('Issues more than one tool agrees on:', '', '| Agreement | Issue | Location |', '| --- | --- | --- |')
    for (const c of shown) lines.push(`| ${c.tools.length} of ${n} | ${c.label} | \`${c.file}:${c.line}\` |`)
  } else {
    lines.push('No issue was reported by more than one tool.')
  }
  return lines.join('\n') + '\n'
}
