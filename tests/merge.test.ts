import { describe, expect, it } from 'vitest'
import { cluster, summary, toSarif } from '@/lib/merge.ts'
import type { Finding } from '@/lib/findings.ts'

const f = (tool: string, file: string, line: number, categories: Finding['categories'], cwes: number[] = []): Finding => ({
  tool,
  ruleId: `${tool}-rule`,
  file,
  line,
  cwes,
  categories,
  message: '',
})

describe('cluster', () => {
  it('joins the same flaw from different tools despite different path roots and nearby lines', () => {
    const out = cluster([
      f('semgrep', 'src/main/java/org/acme/web/Login.java', 40, ['sqli']),
      f('codeql', 'file:///home/runner/work/app/src/main/java/org/acme/web/Login.java', 42, ['sqli']),
      f('findsecbugs', 'org/acme/web/Login.java', 41, ['sqli']),
      f('semgrep', 'src/main/java/org/acme/web/Login.java', 41, ['xss']),
      f('codeql', 'src/main/java/org/acme/web/Login.java', 90, ['sqli']),
    ])
    expect(out[0]).toMatchObject({ kind: 'sqli', tools: ['codeql', 'findsecbugs', 'semgrep'], line: 40 })
    expect(out).toHaveLength(3)
  })

  it('falls back to the CWE, then the rule, for flaws outside the Benchmark categories', () => {
    const out = cluster([f('a', 'x/Y.java', 1, [], [611]), f('b', 'x/Y.java', 2, [], [611]), f('c', 'x/Y.java', 3, [])])
    expect(out.map((c) => [c.kind, c.tools.length])).toEqual([
      ['cwe-611', 2],
      ['rule:c:c-rule', 1],
    ])
  })
})

describe('toSarif and summary', () => {
  const clusters = cluster([f('a', 'p/A.java', 5, ['sqli']), f('b', 'p/A.java', 6, ['sqli']), f('a', 'p/B.java', 1, ['xss'])])

  it('writes valid-looking SARIF with the agreement on each result', () => {
    const log = toSarif(clusters, 2, 1)
    const results = log.runs[0]!.results
    expect(results).toHaveLength(2)
    expect(results[0]!.properties.agreement).toBe(2)
    expect(results[0]!.level).toBe('error')
    expect(results[1]!.level).toBe('warning')
    expect(log.runs[0]!.tool.driver.rules[results[0]!.ruleIndex]!.id).toBe(results[0]!.ruleId)
  })

  it('drops issues below the minimum agreement', () => {
    expect(toSarif(clusters, 2, 2).runs[0]!.results).toHaveLength(1)
  })

  it('summarises the counts for a pull request', () => {
    const md = summary(clusters, ['a', 'b'], 1)
    expect(md).toContain('| 2 of 2 | 1 |')
    expect(md).toContain('`p/A.java:5`')
  })
})

describe('samePaths', () => {
  it('joins paths that end the same way and keeps the longest', async () => {
    const { samePaths } = await import('@/lib/merge')
    const m = samePaths(['bench/src/main/java/a/Login.java', 'a/Login.java', 'Login.java', 'b/Other.java'])
    expect(m.get('a/Login.java')).toBe('bench/src/main/java/a/Login.java')
    expect(m.get('Login.java')).toBe('bench/src/main/java/a/Login.java')
    expect(m.get('b/Other.java')).toBe('b/Other.java')
  })
  it('leaves a short path alone when it fits two files', async () => {
    const { samePaths } = await import('@/lib/merge')
    const m = samePaths(['x/a/Util.java', 'y/a/Util.java', 'a/Util.java'])
    expect(m.get('a/Util.java')).toBe('a/Util.java')
  })
})
