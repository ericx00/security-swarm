import type { Metadata } from 'next'
import { CATEGORIES, CATEGORY_NAMES, CWE_TO_CATEGORY } from '@/lib/categories'
import { isReady, results } from '@/lib/results'
import { BENCHMARK_URL, REPO_URL } from '@/lib/site'
import { TOOLS } from '@/lib/tools'

export const metadata: Metadata = {
  title: 'How it works',
  description: 'How the five scanners are run, matched to the OWASP Benchmark answer key, scored and combined.',
}

export default function Method() {
  const r = isReady(results) ? results : null
  return (
    <article className="prose">
      <h1>How it works</h1>
      <p className="lead">
        Every scanner runs on the same app in a fresh GitHub Actions job, and every number on the site is computed
        from their raw reports by code in the repository.
      </p>

      <h2>The test app</h2>
      <p>
        The{' '}
        <a href={BENCHMARK_URL} rel="noopener noreferrer">
          OWASP Benchmark for Java
        </a>{' '}
        is a web app of {r ? r.benchmark.cases.toLocaleString('en-KE') : '2,740'} small test cases. Each is either
        really vulnerable or a safe look-alike, and an answer key says which. A tool that flags everything finds every
        flaw but also flags every safe case, so the Benchmark scores tools on both.
      </p>

      <h2>Matching findings to the answer key</h2>
      <p>
        A finding counts for a test case when it points into that case&rsquo;s file and its CWE number matches the
        case&rsquo;s kind of flaw. This is how the Benchmark&rsquo;s own scorecards match tools.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Kind of flaw</th>
              <th scope="col">CWE numbers accepted</th>
            </tr>
          </thead>
          <tbody>
            {CATEGORIES.map((c) => (
              <tr key={c}>
                <th scope="row">{CATEGORY_NAMES[c]}</th>
                <td className="mono">{Object.entries(CWE_TO_CATEGORY).filter(([, v]) => v === c).map(([k]) => k).join(', ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>FindSecBugs reports a bug type as well as a CWE number, so its bug types are matched too.</p>

      <h2>The score</h2>
      <ul>
        <li>
          <strong>Real flaws found</strong> (true positive rate): vulnerable test cases a tool reported, out of all
          vulnerable cases.
        </li>
        <li>
          <strong>Safe code flagged</strong> (false positive rate): safe look-alikes a tool reported, out of all safe
          cases.
        </li>
        <li>
          <strong>Score</strong>: the first minus the second, worked out for each kind of flaw and then averaged, as
          the Benchmark does. 0% is guessing and 100% is perfect.
        </li>
        <li>
          <strong>Reports that were real</strong> (precision): of the cases a tool flagged, how many were vulnerable.
        </li>
      </ul>

      <h2>Ways of combining the tools</h2>
      <ul>
        <li>
          <strong>Votes.</strong> A case is flagged when at least <em>k</em> of the tools flag it, for every{' '}
          <em>k</em> from one (any tool) to all of them.
        </li>
        <li>
          <strong>Per-category pick.</strong> For each kind of flaw, use whichever single tool or vote scored best.
          Choosing the best on the same cases it is scored on would flatter it, so the choice is made on the
          odd-numbered test cases and scored on the even-numbered ones only. The best single tool and the best vote
          are chosen and scored the same way, so the comparison is fair.
        </li>
      </ul>

      <h2>The tools</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Tool</th>
              <th scope="col">What it does</th>
              <th scope="col">Rules used</th>
              <th scope="col">Licence</th>
            </tr>
          </thead>
          <tbody>
            {TOOLS.map((t) => (
              <tr key={t.id}>
                <th scope="row">
                  <a href={t.url} rel="noopener noreferrer">
                    {t.name}
                  </a>
                </th>
                <td>{t.about}</td>
                <td>{t.ruleset}</td>
                <td>{t.licence}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Each runs with its default or recommended security rules and no tuning for the Benchmark. The exact commands
        are in{' '}
        <a href={`${REPO_URL}/blob/main/.github/workflows/benchmark.yml`} rel="noopener noreferrer">
          the benchmark workflow
        </a>
        .
      </p>

      <h2>What this does not show</h2>
      <ul>
        <li>
          The Benchmark is small, made-up servlet code. A real codebase has longer paths between input and danger, so
          every tool finds less there.
        </li>
        <li>
          Tool makers know the Benchmark, and some have tuned their rules for it. Scores here say how a tool does on
          this app, not which tool is best for yours.
        </li>
        <li>
          Findings with a CWE outside the table above, or no CWE at all, cannot count, so a tool that labels flaws
          loosely can score lower than it deserves.
        </li>
        <li>
          There is no AI step. Adding a language model to check each finding is a known way to cut false alarms, but
          it costs money for every run, so it is left out until it can be measured on a budget.
        </li>
      </ul>
    </article>
  )
}
