/**
 * Score every scanner's report against the OWASP Benchmark answer key, then score ways of combining
 * them, and write data/results.json for the site.
 *
 *   node scripts/score.ts --expected path/to/expectedresults-1.2.csv --reports reports/ \
 *     --benchmark-commit <sha> [--out data/results.json]
 *
 * The reports folder holds each tool's report under the file name in lib/tools.ts, and optionally
 * <tool>.version.txt with the tool's version. A missing or unreadable report marks that tool as
 * failed; the rest are still scored.
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { parseArgs } from 'node:util'
import { CATEGORIES, type Category } from '../lib/categories.ts'
import { parseReport } from '../lib/findings.ts'
import {
  agreement,
  detections,
  isTrain,
  parseExpected,
  routerStrategy,
  score,
  testOf,
  toolStrategy,
  voteStrategy,
  votes,
  type Strategy,
} from '../lib/score.ts'
import { TOOLS } from '../lib/tools.ts'

const { values } = parseArgs({
  options: {
    expected: { type: 'string' },
    reports: { type: 'string' },
    'benchmark-commit': { type: 'string', default: 'unknown' },
    out: { type: 'string', default: 'data/results.json' },
  },
})
if (!values.expected || !values.reports) {
  console.error('usage: node scripts/score.ts --expected <csv> --reports <dir> [--benchmark-commit <sha>] [--out <file>]')
  process.exit(2)
}

const cases = parseExpected(readFileSync(values.expected, 'utf8'))
const byTool = new Map<string, Map<string, Set<Category>>>()
const toolRows = []
for (const t of TOOLS) {
  const path = join(values.reports, t.file)
  const versionPath = join(values.reports, `${t.id}.version.txt`)
  const version = existsSync(versionPath) ? readFileSync(versionPath, 'utf8').trim().split('\n')[0]!.slice(0, 80) : 'unknown'
  if (!existsSync(path)) {
    toolRows.push({ ...t, version, status: 'failed' as const, reason: 'no report', findings: 0, inTests: 0, mapped: 0 })
    continue
  }
  try {
    const findings = parseReport(t.file, readFileSync(path, 'utf8'), t.id)
    const inTests = findings.filter((f) => testOf(f.file)).length
    const mapped = findings.filter((f) => testOf(f.file) && f.categories.length > 0).length
    if (findings.length === 0) throw new Error('the report has no findings')
    byTool.set(t.id, detections(findings))
    toolRows.push({ ...t, version, status: 'ok' as const, reason: '', findings: findings.length, inTests, mapped })
    console.log(`${t.id}: ${findings.length} findings, ${inTests} in test cases, ${mapped} with a Benchmark category`)
  } catch (err) {
    toolRows.push({ ...t, version, status: 'failed' as const, reason: String((err as Error).message).slice(0, 200), findings: 0, inTests: 0, mapped: 0 })
  }
}

const ok = TOOLS.filter((t) => byTool.has(t.id))
if (ok.length < 2) {
  console.error(`only ${ok.length} tool report(s) could be read; need at least 2`)
  process.exit(1)
}

const v = votes(cases, byTool)
const n = ok.length
const toolStrategies = ok.map((t) => toolStrategy(t.id, t.name, v))
const voteStrategies = Array.from({ length: n }, (_, i) => voteStrategy(i + 1, n, v))
const candidates: Strategy[] = [...toolStrategies, ...voteStrategies]
const { strategy: router, picks } = routerStrategy(cases, candidates)

const all = [...candidates]
const summary = (s: Strategy, set = cases) => {
  const r = score(set, s.flagged)
  return { id: s.id, label: s.label, kind: s.kind, overall: r.overall, categories: r.categories }
}

const test = cases.filter((c) => !isTrain(c))
const train = cases.filter(isTrain)
// On the judging half, compare the router with the single tool and the vote that looked best on the training half.
const bestOn = (list: Strategy[], set: typeof cases) =>
  list.reduce((a, b) => (score(set, b.flagged).overall.score > score(set, a.flagged).overall.score ? b : a))
const bestTool = bestOn(toolStrategies, train)
const bestVote = bestOn(voteStrategies, train)

const results = {
  status: 'ready',
  generatedAt: new Date().toISOString(),
  benchmark: {
    name: 'OWASP Benchmark for Java',
    version: '1.2',
    repo: 'https://github.com/OWASP-Benchmark/BenchmarkJava',
    commit: values['benchmark-commit'],
    cases: cases.length,
    real: cases.filter((c) => c.real).length,
    categories: Object.fromEntries(
      CATEGORIES.map((c) => [c, { cases: cases.filter((x) => x.category === c).length, real: cases.filter((x) => x.category === c && x.real).length }]),
    ),
  },
  tools: toolRows,
  strategies: all.map((s) => summary(s)),
  heldOut: {
    note: 'Odd-numbered test cases chose; these figures are on the even-numbered half only.',
    cases: test.length,
    picks,
    rows: [summary(bestTool, test), summary(bestVote, test), summary(router, test)].map((r, i) => ({
      ...r,
      role: ['best single tool on the training half', 'best vote on the training half', 'per-category pick'][i],
    })),
  },
  agreement: agreement(cases, v, n),
}

mkdirSync(dirname(values.out!), { recursive: true })
writeFileSync(values.out!, JSON.stringify(results, null, 2) + '\n')
console.log(`wrote ${values.out}`)
for (const s of results.strategies) console.log(`${s.label.padEnd(36)} score ${(s.overall.score * 100).toFixed(1)}  tpr ${(s.overall.tpr * 100).toFixed(1)}  fpr ${(s.overall.fpr * 100).toFixed(1)}`)
for (const r of results.heldOut.rows) console.log(`held out: ${r.label.padEnd(36)} score ${(r.overall.score * 100).toFixed(1)}`)
