import raw from '@/data/results.json'
import { CATEGORIES, type Category } from './categories.ts'
import type { Rates } from './score.ts'

export interface ToolRow {
  id: string
  name: string
  file: string
  about: string
  url: string
  licence: string
  ruleset: string
  version: string
  status: 'ok' | 'failed'
  reason: string
  findings: number
  inTests: number
  mapped: number
}

export interface StrategyRow {
  id: string
  label: string
  kind: 'tool' | 'vote' | 'router'
  overall: Rates
  categories: Record<Category, Rates>
}

export interface ReadyResults {
  status: 'ready'
  generatedAt: string
  benchmark: {
    name: string
    version: string
    repo: string
    commit: string
    cases: number
    real: number
    categories: Record<Category, { cases: number; real: number }>
  }
  tools: ToolRow[]
  strategies: StrategyRow[]
  heldOut: {
    note: string
    cases: number
    picks: Record<Category, string>
    rows: (StrategyRow & { role: string })[]
  }
  agreement: { tools: number; cases: number; real: number; share: number }[]
}

export type Results = ReadyResults | { status: 'pending' }

export const results = raw as unknown as Results

export function isReady(r: Results): r is ReadyResults {
  return r.status === 'ready'
}

/** 0.4123 -> "41.2%". */
export function pct(value: number, digits = 1): string {
  return `${(value * 100).toFixed(digits)}%`
}

/** The Benchmark score as people quote it: 0.36 -> "36". */
export function points(value: number): string {
  return (value * 100).toFixed(0)
}

export function okTools(r: ReadyResults): ToolRow[] {
  return r.tools.filter((t) => t.status === 'ok')
}

export function best(rows: StrategyRow[]): StrategyRow {
  return rows.reduce((a, b) => (b.overall.score > a.overall.score ? b : a))
}

export function toolName(r: ReadyResults, id: string): string {
  return r.tools.find((t) => t.id === id)?.name ?? id
}

export function presentCategories(r: ReadyResults): Category[] {
  return CATEGORIES.filter((c) => (r.benchmark.categories[c]?.cases ?? 0) > 0)
}

/**
 * The finding the page leads with: how the held-out per-category pick compares with the best
 * single tool, on cases neither of them was chosen on.
 */
export function headline(r: ReadyResults) {
  const [tool, vote, router] = r.heldOut.rows
  if (!tool || !vote || !router) return undefined
  return { tool, vote, router, gain: router.overall.score - tool.overall.score }
}

/** Tools print their version in different shapes ("Version: 0.77.0", "bearer version 2.1.3, build …"); show just the number. */
export function shortVersion(v: string | undefined): string {
  if (!v) return ''
  const m = v.match(/\d+\.\d+(?:\.\d+)?/)
  return m ? m[0] : v.slice(0, 20)
}
