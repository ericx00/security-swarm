/**
 * Merge several scanners' reports into one SARIF log that says how many tools agree on each issue.
 *
 *   node scripts/merge.ts --out merged.sarif [--min-agreement 1] [--summary summary.md] <report>...
 *
 * Each report is a SARIF log, a SpotBugs XML report, or a Bearer JSON report (*.bearer.json). The
 * tool name is the SARIF driver name, or the file name without its extension.
 */
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs'
import { basename } from 'node:path'
import { parseArgs } from 'node:util'
import { parseReport, type Finding } from '../lib/findings.ts'
import { cluster, summary, toSarif } from '../lib/merge.ts'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string', default: 'swarm.sarif' },
    'min-agreement': { type: 'string', default: '1' },
    summary: { type: 'string' },
  },
})
const min = Math.max(1, Number(values['min-agreement']) || 1)
const files = positionals.flatMap((p) => p.split(/\s+/)).filter(Boolean)
if (files.length === 0) {
  console.error('usage: node scripts/merge.ts --out merged.sarif [--min-agreement N] [--summary file.md] <report>...')
  process.exit(2)
}

const findings: Finding[] = []
const tools: string[] = []
for (const file of files) {
  const text = readFileSync(file, 'utf8')
  let tool = basename(file).replace(/\.(bearer\.json|sarif\.json|sarif|json|xml)$/i, '')
  if (!file.endsWith('.xml')) {
    try {
      const name = (JSON.parse(text) as { runs?: { tool?: { driver?: { name?: string } } }[] }).runs?.[0]?.tool?.driver?.name
      if (name) tool = name
    } catch {
      /* parseReport reports the error below */
    }
  }
  while (tools.includes(tool)) tool += "'"
  tools.push(tool)
  const found = parseReport(file, text, tool)
  console.log(`${tool}: ${found.length} findings from ${file}`)
  findings.push(...found)
}

const clusters = cluster(findings)
writeFileSync(values.out!, JSON.stringify(toSarif(clusters, tools.length, min), null, 2) + '\n')
const md = summary(clusters, tools, min)
if (values.summary) writeFileSync(values.summary, md)
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md)
console.log(md)
