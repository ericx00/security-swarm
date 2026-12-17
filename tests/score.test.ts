import { describe, expect, it } from 'vitest'
import type { Category } from '@/lib/categories.ts'
import {
  agreement,
  detections,
  parseExpected,
  rates,
  routerStrategy,
  score,
  testOf,
  toolStrategy,
  voteStrategy,
  votes,
} from '@/lib/score.ts'
import type { Finding } from '@/lib/findings.ts'

const csv = `# test name, category, real vulnerability, cwe
BenchmarkTest00001,sqli,true,89
BenchmarkTest00002,sqli,false,89
BenchmarkTest00003,xss,true,79
BenchmarkTest00004,xss,false,79
`
const cases = parseExpected(csv)

const find = (test: string, categories: Category[], tool = 't'): Finding => ({
  tool,
  ruleId: 'r',
  file: `src/${test}.java`,
  line: 1,
  cwes: [],
  categories,
  message: '',
})

describe('parseExpected', () => {
  it('reads the answer key', () => {
    expect(cases).toHaveLength(4)
    expect(cases[0]).toEqual({ name: 'BenchmarkTest00001', number: 1, category: 'sqli', real: true, cwe: 89 })
  })
  it('rejects a line it does not understand', () => {
    expect(() => parseExpected('BenchmarkTest00001,nosuch,true,1')).toThrow()
  })
})

describe('testOf', () => {
  it('finds the test case in a path', () => {
    expect(testOf('org/owasp/benchmark/testcode/BenchmarkTest01234.java')).toBe('BenchmarkTest01234')
    expect(testOf('org/owasp/benchmark/helpers/Utils.java')).toBeNull()
  })
})

describe('score', () => {
  it('only counts a report of the test case’s own category', () => {
    const det = new Map([['a', detections([find('BenchmarkTest00001', ['xss']), find('BenchmarkTest00003', ['xss'])])]])
    const v = votes(cases, det)
    const r = score(cases, toolStrategy('a', 'A', v).flagged)
    expect(r.categories.sqli).toMatchObject({ tp: 0, fn: 1, fp: 0, tn: 1 })
    expect(r.categories.xss).toMatchObject({ tp: 1, fn: 0, fp: 0, tn: 1, tpr: 1, fpr: 0, score: 1 })
    // Averaged over the two categories that have cases: (0 + 1) / 2.
    expect(r.overall.tpr).toBe(0.5)
    expect(r.overall.score).toBe(0.5)
  })

  it('reports nothing as zero, not NaN', () => {
    expect(rates({ tp: 0, fn: 0, fp: 0, tn: 0 })).toMatchObject({ tpr: 0, fpr: 0, score: 0, precision: 0 })
  })
})

describe('votes and the router', () => {
  const det = new Map([
    ['a', detections([find('BenchmarkTest00001', ['sqli']), find('BenchmarkTest00002', ['sqli']), find('BenchmarkTest00003', ['xss'])])],
    ['b', detections([find('BenchmarkTest00001', ['sqli']), find('BenchmarkTest00004', ['xss'])])],
  ])
  const v = votes(cases, det)

  it('counts the tools behind each test case', () => {
    expect(v.get('BenchmarkTest00001')).toEqual(['a', 'b'])
    expect(v.get('BenchmarkTest00002')).toEqual(['a'])
    expect(agreement(cases, v, 2)).toEqual([
      { tools: 0, cases: 0, real: 0, share: 0 },
      { tools: 1, cases: 3, real: 1, share: 1 / 3 },
      { tools: 2, cases: 1, real: 1, share: 1 },
    ])
  })

  it('a stricter vote trades reports for precision', () => {
    const any = score(cases, voteStrategy(1, 2, v).flagged).overall
    const both = score(cases, voteStrategy(2, 2, v).flagged).overall
    expect(any.tp).toBeGreaterThan(both.tp)
    expect(both.fp).toBe(0)
  })

  it('the router picks per category from the odd-numbered half only', () => {
    const candidates = [toolStrategy('a', 'A', v), toolStrategy('b', 'B', v), voteStrategy(1, 2, v), voteStrategy(2, 2, v)]
    const { picks } = routerStrategy(cases, candidates)
    // Odd cases are 00001 (sqli, real) and 00003 (xss, real). Tool a finds both; it is listed first.
    expect(picks.sqli).toBe('tool:a')
    expect(picks.xss).toBe('tool:a')
  })
})
