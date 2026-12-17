import { CATEGORIES, isCategory, type Category } from './categories.ts'
import type { Finding } from './findings.ts'

/** One Benchmark test case: a small servlet that either has the flaw its category names, or looks like it does. */
export interface TestCase {
  name: string
  number: number
  category: Category
  real: boolean
  cwe: number
}

/** Read expectedresults-1.2.csv: "BenchmarkTest00001,pathtraver,true,22". */
export function parseExpected(csv: string): TestCase[] {
  const out: TestCase[] = []
  for (const raw of csv.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const [name, category, real, cwe] = line.split(',').map((s) => s.trim())
    const m = /^BenchmarkTest(\d+)$/.exec(name ?? '')
    if (!m || !category || !isCategory(category)) throw new Error(`unexpected line in expected results: ${line}`)
    out.push({ name: name!, number: Number(m[1]), category, real: real === 'true', cwe: Number(cwe) })
  }
  return out
}

/** The Benchmark test case a finding sits in, from its file path, or null. */
export function testOf(file: string): string | null {
  const m = /(BenchmarkTest\d{5})\b/.exec(file)
  return m ? m[1]! : null
}

/** For one tool: for each test case, the categories the tool reported anywhere in that test's file. */
export function detections(findings: Finding[]): Map<string, Set<Category>> {
  const out = new Map<string, Set<Category>>()
  for (const f of findings) {
    const t = testOf(f.file)
    if (!t) continue
    let set = out.get(t)
    if (!set) out.set(t, (set = new Set()))
    for (const c of f.categories) set.add(c)
  }
  return out
}

export interface Counts {
  tp: number
  fn: number
  fp: number
  tn: number
}

export interface Rates extends Counts {
  /** True positive rate: real flaws reported, out of all real flaws. */
  tpr: number
  /** False positive rate: harmless look-alikes reported, out of all look-alikes. */
  fpr: number
  /** The Benchmark score: tpr minus fpr. Zero is no better than guessing; one is perfect. */
  score: number
  /** Precision: reports that were real, out of all reports. */
  precision: number
}

export function rates(c: Counts): Rates {
  const tpr = c.tp + c.fn ? c.tp / (c.tp + c.fn) : 0
  const fpr = c.fp + c.tn ? c.fp / (c.fp + c.tn) : 0
  const precision = c.tp + c.fp ? c.tp / (c.tp + c.fp) : 0
  return { ...c, tpr, fpr, score: tpr - fpr, precision }
}

export interface Scored {
  overall: Rates
  categories: Record<Category, Rates>
}

/**
 * Score a verdict over a set of cases the way the Benchmark scorecard does: per category, then the
 * overall figures as the plain average of the category figures, so a large category cannot hide
 * a weak small one.
 */
export function score(cases: TestCase[], flagged: (c: TestCase) => boolean): Scored {
  const counts = Object.fromEntries(CATEGORIES.map((c) => [c, { tp: 0, fn: 0, fp: 0, tn: 0 }])) as Record<Category, Counts>
  for (const tc of cases) {
    const hit = flagged(tc)
    const k = counts[tc.category]
    if (tc.real) hit ? k.tp++ : k.fn++
    else hit ? k.fp++ : k.tn++
  }
  const categories = Object.fromEntries(CATEGORIES.map((c) => [c, rates(counts[c])])) as Record<Category, Rates>
  const present = CATEGORIES.filter((c) => counts[c].tp + counts[c].fn + counts[c].fp + counts[c].tn > 0)
  const avg = (key: 'tpr' | 'fpr' | 'precision') => present.reduce((s, c) => s + categories[c][key], 0) / Math.max(1, present.length)
  const sum = (key: keyof Counts) => present.reduce((s, c) => s + counts[c][key], 0)
  const overall: Rates = {
    tp: sum('tp'),
    fn: sum('fn'),
    fp: sum('fp'),
    tn: sum('tn'),
    tpr: avg('tpr'),
    fpr: avg('fpr'),
    precision: avg('precision'),
    score: avg('tpr') - avg('fpr'),
  }
  return { overall, categories }
}

/** A way of turning the tools' reports into one verdict per test case. */
export interface Strategy {
  id: string
  label: string
  kind: 'tool' | 'vote' | 'router'
  /** How many tools flagged this test case's own category, and which. */
  flagged: (c: TestCase) => boolean
}

export type Votes = Map<string, string[]>

/** For each test case, the tools that reported its own category in its file. */
export function votes(cases: TestCase[], byTool: Map<string, Map<string, Set<Category>>>): Votes {
  const out: Votes = new Map()
  for (const tc of cases) {
    const who: string[] = []
    for (const [tool, det] of byTool) if (det.get(tc.name)?.has(tc.category)) who.push(tool)
    out.set(tc.name, who)
  }
  return out
}

export function toolStrategy(tool: string, label: string, v: Votes): Strategy {
  return { id: `tool:${tool}`, label, kind: 'tool', flagged: (c) => v.get(c.name)!.includes(tool) }
}

export function voteStrategy(k: number, n: number, v: Votes): Strategy {
  const label = k === 1 ? `Any of the ${n} tools` : k === n ? `All ${n} tools agree` : `At least ${k} of ${n} tools agree`
  return { id: `vote:${k}`, label, kind: 'vote', flagged: (c) => v.get(c.name)!.length >= k }
}

/** Odd-numbered test cases choose; even-numbered test cases judge. */
export const isTrain = (c: TestCase) => c.number % 2 === 1

/**
 * Per category, pick whichever single tool or vote scored best on the training half, then use that
 * pick for every test case of the category. Judged only on the other half, so it cannot grade itself.
 */
export function routerStrategy(cases: TestCase[], candidates: Strategy[]): { strategy: Strategy; picks: Record<Category, string> } {
  const train = cases.filter(isTrain)
  const picks = {} as Record<Category, string>
  const byId = new Map(candidates.map((s) => [s.id, s]))
  for (const cat of CATEGORIES) {
    const inCat = train.filter((c) => c.category === cat)
    let best = candidates[0]!
    let bestScore = -Infinity
    for (const s of candidates) {
      const r = score(inCat, s.flagged).categories[cat].score
      if (r > bestScore + 1e-12) {
        best = s
        bestScore = r
      }
    }
    picks[cat] = best.id
  }
  const strategy: Strategy = {
    id: 'router',
    label: 'Best tool or vote per category',
    kind: 'router',
    flagged: (c) => byId.get(picks[c.category])!.flagged(c),
  }
  return { strategy, picks }
}

/** How often a test case is a real flaw, by how many tools reported it. */
export function agreement(cases: TestCase[], v: Votes, n: number) {
  return Array.from({ length: n + 1 }, (_, k) => {
    const group = cases.filter((c) => v.get(c.name)!.length === k)
    const real = group.filter((c) => c.real).length
    return { tools: k, cases: group.length, real, share: group.length ? real / group.length : 0 }
  })
}
