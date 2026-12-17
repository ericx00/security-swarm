/** The free scanners in the swarm, the report file each writes, and what each one is. */
export interface ToolInfo {
  id: string
  name: string
  file: string
  about: string
  url: string
  licence: string
  ruleset: string
}

export const TOOLS: ToolInfo[] = [
  {
    id: 'semgrep',
    name: 'Semgrep CE',
    file: 'semgrep.sarif',
    about: 'Pattern and dataflow rules over the source code.',
    url: 'https://github.com/semgrep/semgrep',
    licence: 'LGPL-2.1 engine; Semgrep Rules License for the rules',
    ruleset: 'p/java and p/security-audit',
  },
  {
    id: 'codeql',
    name: 'CodeQL',
    file: 'codeql.sarif',
    about: 'Builds a database of the compiled program and runs taint-tracking queries over it.',
    url: 'https://codeql.github.com',
    licence: 'Free for open-source code and research',
    ruleset: 'java-security-extended',
  },
  {
    id: 'findsecbugs',
    name: 'SpotBugs with FindSecBugs',
    file: 'findsecbugs.xml',
    about: 'Checks the compiled bytecode for insecure patterns.',
    url: 'https://find-sec-bugs.github.io',
    licence: 'LGPL-3.0',
    ruleset: "the Benchmark's own security include filter",
  },
  {
    id: 'bearer',
    name: 'Bearer CLI',
    file: 'bearer.bearer.json',
    about: 'Rules focused on data security and the OWASP Top 10.',
    url: 'https://github.com/bearer/bearer',
    licence: 'Elastic License 2.0',
    ruleset: 'default rules',
  },
  {
    id: 'opentaint',
    name: 'OpenTaint',
    file: 'opentaint.sarif',
    about: 'Interprocedural taint analysis of the compiled program.',
    url: 'https://github.com/seqra/opentaint',
    licence: 'See its repository',
    ruleset: 'default rules, all severities',
  },
]
