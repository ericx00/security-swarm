import { describe, expect, it } from 'vitest'
import { cwesIn, parseBearerJson, parseReport, parseSarif, parseSpotbugsXml } from '@/lib/findings.ts'

const uri = 'src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00008.java'

describe('cwesIn', () => {
  it('reads the CWE spellings tools use', () => {
    expect(cwesIn('external/cwe/cwe-089 CWE-79: XSS cwe_22 CWE 78')).toEqual([22, 78, 79, 89])
    expect(cwesIn('no weakness named here, not even cwe-')).toEqual([])
  })
})

describe('parseSarif', () => {
  it('finds rules in the driver by id (Semgrep)', () => {
    const log = {
      runs: [
        {
          tool: { driver: { name: 'semgrep', rules: [{ id: 'r', properties: { tags: ['CWE-89: SQL Injection'] } }] } },
          results: [{ ruleId: 'r', message: { text: 'm' }, locations: [{ physicalLocation: { artifactLocation: { uri }, region: { startLine: 7 } } }] }],
        },
      ],
    }
    const [f] = parseSarif(log, 'semgrep')
    expect(f).toMatchObject({ file: uri, line: 7, cwes: [89], categories: ['sqli'], ruleId: 'r' })
  })

  it('follows a rule reference into tool extensions (CodeQL)', () => {
    const log = {
      runs: [
        {
          tool: {
            driver: { name: 'CodeQL', rules: [{ id: 'decoy', properties: { tags: ['external/cwe/cwe-079'] } }] },
            extensions: [{ name: 'q', rules: [{ id: 'java/path-injection', properties: { tags: ['external/cwe/cwe-022', 'external/cwe/cwe-023'] } }] }],
          },
          results: [
            {
              ruleId: 'java/path-injection',
              rule: { id: 'java/path-injection', index: 0, toolComponent: { index: 0 } },
              message: { text: 'm' },
              locations: [{ physicalLocation: { artifactLocation: { uri }, region: { startLine: 3 } } }],
            },
          ],
        },
      ],
    }
    const [f] = parseSarif(log, 'codeql')
    expect(f!.cwes).toEqual([22, 23])
    expect(f!.categories).toEqual(['pathtraver'])
  })

  it('leaves unknown weaknesses without a category', () => {
    const log = { runs: [{ tool: { driver: { rules: [{ id: 'x', properties: { tags: ['CWE-1333'] } }] } }, results: [{ ruleId: 'x', locations: [] }] }] }
    expect(parseSarif(log, 't')[0]).toMatchObject({ cwes: [1333], categories: [], file: '', line: 0 })
  })
})

describe('parseSpotbugsXml', () => {
  it('reads single- and double-quoted attributes and counts the bug type', () => {
    const xml = `<BugCollection><BugInstance type='STATIC_IV' cweid='329' priority='2'><Class classname='a'/><SourceLine classname='a' start='12' end='12' sourcepath='org/owasp/benchmark/testcode/BenchmarkTest00008.java'/></BugInstance>
    <BugInstance type="SQL_INJECTION_JDBC" cweid="89"><SourceLine classname="b" start="30" sourcepath="org/owasp/benchmark/testcode/BenchmarkTest00009.java"></SourceLine></BugInstance></BugCollection>`
    const [a, b] = parseSpotbugsXml(xml, 'findsecbugs')
    expect(a).toMatchObject({ ruleId: 'STATIC_IV', line: 12, cwes: [329], categories: ['crypto'] })
    expect(b).toMatchObject({ ruleId: 'SQL_INJECTION_JDBC', line: 30, categories: ['sqli'] })
  })
})

describe('parseBearerJson', () => {
  it('reads findings listed under severities', () => {
    const report = { high: [{ id: 'java_lang_weak_hash_md5', cwe_ids: ['328'], filename: uri, line_number: 50, title: 'Weak hash' }] }
    expect(parseBearerJson(report, 'bearer')[0]).toMatchObject({ categories: ['hash'], line: 50, ruleId: 'java_lang_weak_hash_md5' })
  })
  it('reads a flat findings list too', () => {
    const report = { findings: [{ rule_id: 'x', cwe_ids: [79], full_filename: uri, source: { start: { line: 4 } } }] }
    expect(parseBearerJson(report, 'bearer')[0]).toMatchObject({ categories: ['xss'], line: 4 })
  })
})

describe('parseReport', () => {
  it('chooses the parser from the name and content', () => {
    expect(parseReport('a.xml', '<BugCollection/>', 't')).toEqual([])
    expect(parseReport('a.sarif', '{"runs":[]}', 't')).toEqual([])
    expect(parseReport('a.bearer.json', '{"high":[]}', 't')).toEqual([])
  })
})
