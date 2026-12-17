import type { Metadata } from 'next'
import { ACTION_REF, REPO_URL } from '@/lib/site'

export const metadata: Metadata = {
  title: 'Use the Action',
  description: 'A GitHub Action that merges the reports of several free scanners and says how many tools agree on each issue.',
}

const workflow = `name: Security swarm
on: [pull_request]

permissions:
  contents: read
  security-events: write

jobs:
  scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5

      # Any scanners that write SARIF, SpotBugs XML or Bearer JSON. Two are shown.
      - run: pipx run semgrep scan --config p/security-audit --metrics=off --sarif --output semgrep.sarif || true
      - uses: github/codeql-action/init@v4
        with: { languages: javascript-typescript, queries: security-extended }
      - uses: github/codeql-action/analyze@v4
        with: { output: codeql, upload: never }

      - uses: ${ACTION_REF}
        with:
          reports: semgrep.sarif codeql/*.sarif
          min-agreement: 1

      - uses: github/codeql-action/upload-sarif@v4
        with:
          sarif_file: swarm.sarif
          category: security-swarm`

export default function ActionPage() {
  return (
    <article className="prose">
      <h1>Use the Action</h1>
      <p className="lead">
        Run any free scanners you like, then let the Action merge their reports into one SARIF log. Each issue says
        how many tools found it, so you can read the agreed ones first.
      </p>

      <h2>What it does</h2>
      <ul>
        <li>Reads SARIF logs, SpotBugs or FindSecBugs XML, and Bearer JSON reports.</li>
        <li>
          Groups findings that point at the same file, within five lines of each other, and describe the same kind of
          flaw (matched by CWE number, so tools that name the flaw differently still line up).
        </li>
        <li>
          Writes one result per issue with its <code>agreement</code> count and the tools that reported it. Issues
          that at least half the tools, and at least two, agree on are marked as errors; the rest are warnings.
        </li>
        <li>Adds a summary table to the job page, and can leave out issues fewer tools than you choose agree on.</li>
        <li>Runs on Node alone with no packages to install, no account, no key and no cost.</li>
      </ul>

      <h2>Add it to a workflow</h2>
      <pre className="code">
        <code>{workflow}</code>
      </pre>

      <h2>Inputs</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Input</th>
              <th scope="col">What it does</th>
              <th scope="col">Default</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row" className="mono">reports</th>
              <td>Paths to the reports, separated by spaces. Patterns such as codeql/*.sarif work.</td>
              <td>required</td>
            </tr>
            <tr>
              <th scope="row" className="mono">output</th>
              <td>Where to write the merged SARIF log.</td>
              <td className="mono">swarm.sarif</td>
            </tr>
            <tr>
              <th scope="row" className="mono">min-agreement</th>
              <td>Leave out issues that fewer tools than this report.</td>
              <td className="mono">1</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>How much to trust agreement</h2>
      <p>
        The <a href="/">findings page</a> shows, on the OWASP Benchmark, how often a test case flagged by one, two or
        more tools really was vulnerable. That is a measured answer for these tools on that app, not a promise about
        yours. Agreement also misses flaws that only one tool can see, so keep single-tool findings rather than
        dropping them.
      </p>
      <p>
        The code is in <a href={`${REPO_URL}/blob/main/lib/merge.ts`} rel="noopener noreferrer">lib/merge.ts</a>, and
        its tests are in the same repository.
      </p>
    </article>
  )
}
