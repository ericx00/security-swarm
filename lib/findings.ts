import { categoryOfCwe, SPOTBUGS_TYPES, type Category } from './categories.ts'

/** One issue reported by one tool, reduced to what scoring and merging need. */
export interface Finding {
  tool: string
  ruleId: string
  file: string
  line: number
  cwes: number[]
  categories: Category[]
  message: string
}

const CWE_PATTERN = /\bcwe[-_/ :]?0*(\d{1,4})\b/gi

/** Every CWE number named in a piece of text, such as "external/cwe/cwe-089" or "CWE-79: XSS". */
export function cwesIn(text: string): number[] {
  const out = new Set<number>()
  for (const m of text.matchAll(CWE_PATTERN)) {
    const n = Number(m[1])
    if (n > 0) out.add(n)
  }
  return [...out].sort((a, b) => a - b)
}

function categoriesOf(cwes: number[]): Category[] {
  const out = new Set<Category>()
  for (const c of cwes) {
    const cat = categoryOfCwe(c)
    if (cat) out.add(cat)
  }
  return [...out].sort()
}

type Json = Record<string, unknown>
const obj = (v: unknown): Json => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : {})
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const str = (v: unknown): string => (typeof v === 'string' ? v : '')

/** The text of a rule's fields that name its CWEs: tags, a cwe property, and taxonomy links. */
function cweText(rule: Json): string {
  const props = obj(rule.properties)
  const parts = [
    ...arr(props.tags).map(str),
    JSON.stringify(props.cwe ?? ''),
    ...arr(rule.relationships).map((r) => str(obj(obj(r).target).id)),
  ]
  return parts.join(' ')
}

/** Read the findings from a SARIF 2.1.0 log, as written by Semgrep, CodeQL, OpenTaint and others. */
export function parseSarif(log: unknown, tool: string): Finding[] {
  const out: Finding[] = []
  for (const runValue of arr(obj(log).runs)) {
    const run = obj(runValue)
    const toolInfo = obj(run.tool)
    const components = [obj(toolInfo.driver), ...arr(toolInfo.extensions).map(obj)]
    const byId = new Map<string, Json>()
    for (const comp of components) {
      for (const r of arr(comp.rules).map(obj)) {
        const id = str(r.id)
        if (id && !byId.has(id)) byId.set(id, r)
      }
    }
    for (const resultValue of arr(run.results)) {
      const result = obj(resultValue)
      const ref = obj(result.rule)
      // A rule reference with a toolComponent index points into tool.extensions; without one, into the driver.
      const extIndex = obj(ref.toolComponent).index
      const component = typeof extIndex === 'number' ? components[1 + extIndex] : components[0]
      const ruleIndex = typeof ref.index === 'number' ? ref.index : typeof result.ruleIndex === 'number' ? result.ruleIndex : -1
      let rule: Json = ruleIndex >= 0 ? obj(arr(component?.rules)[ruleIndex]) : {}
      const ruleId = str(result.ruleId) || str(ref.id) || str(rule.id)
      if (str(rule.id) !== ruleId) rule = byId.get(ruleId) ?? rule
      const loc = obj(obj(arr(result.locations)[0]).physicalLocation)
      const file = str(obj(loc.artifactLocation).uri)
      const line = Number(obj(loc.region).startLine) || 0
      const cwes = cwesIn(`${cweText(rule)} ${cweText(result)}`)
      out.push({
        tool,
        ruleId,
        file,
        line,
        cwes,
        categories: categoriesOf(cwes),
        message: str(obj(result.message).text).slice(0, 500),
      })
    }
  }
  return out
}

function attr(tag: string, name: string): string {
  const m = new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)')`).exec(tag)
  return m ? (m[1] ?? m[2] ?? '') : ''
}

/** Read the findings from a SpotBugs XML report (with the FindSecBugs plugin). */
export function parseSpotbugsXml(xml: string, tool: string): Finding[] {
  const out: Finding[] = []
  for (const m of xml.matchAll(/<BugInstance\b[^>]*>[\s\S]*?<\/BugInstance>/g)) {
    const block = m[0]
    const open = /<BugInstance\b[^>]*>/.exec(block)![0]
    const type = attr(open, 'type')
    const cweAttr = Number(attr(open, 'cweid'))
    const source = /<SourceLine\b[^>]*\ssourcepath=["'][^"']*["'][^>]*>/.exec(block)?.[0] ?? ''
    const cwes = cweAttr > 0 ? [cweAttr] : []
    // FindSecBugs files some crypto patterns under CWEs outside the table (STATIC_IV under CWE-329,
    // for one), so its own bug type counts as well.
    const fromType = SPOTBUGS_TYPES[type]
    const categories = [...new Set([...categoriesOf(cwes), ...(fromType ? [fromType] : [])])].sort()
    const message = /<LongMessage>([\s\S]*?)<\/LongMessage>/.exec(block)?.[1] ?? type
    out.push({
      tool,
      ruleId: type,
      file: attr(source, 'sourcepath'),
      line: Number(attr(source, 'start')) || 0,
      cwes,
      categories,
      message: message.slice(0, 500),
    })
  }
  return out
}

/**
 * Read the findings from a Bearer JSON report. Bearer has written its findings both as lists under
 * severity names and as a flat findings list, so any object with a file name and CWE ids counts.
 */
export function parseBearerJson(report: unknown, tool: string): Finding[] {
  const out: Finding[] = []
  const walk = (v: unknown) => {
    if (Array.isArray(v)) return v.forEach(walk)
    if (!v || typeof v !== 'object') return
    const o = v as Json
    const file = str(o.full_filename) || str(o.filename)
    if (file && Array.isArray(o.cwe_ids)) {
      const cwes = [...new Set(o.cwe_ids.map((c) => Number(String(c).replace(/\D/g, ''))).filter((n) => n > 0))].sort(
        (a, b) => a - b,
      )
      out.push({
        tool,
        ruleId: str(o.id) || str(o.rule_id),
        file,
        line: Number(o.line_number ?? obj(obj(o.source).start).line) || 0,
        cwes,
        categories: categoriesOf(cwes),
        message: (str(o.title) || str(o.description)).slice(0, 500),
      })
      return
    }
    Object.values(o).forEach(walk)
  }
  walk(report)
  return out
}

/** Pick the parser from the file name: .sarif and .json SARIF logs, SpotBugs .xml, Bearer .bearer.json. */
export function parseReport(name: string, text: string, tool: string): Finding[] {
  if (name.endsWith('.xml')) return parseSpotbugsXml(text, tool)
  const json: unknown = JSON.parse(text)
  if (name.endsWith('.bearer.json') || !Array.isArray(obj(json).runs)) return parseBearerJson(json, tool)
  return parseSarif(json, tool)
}
