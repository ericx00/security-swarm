import Link from 'next/link'
import { CATEGORY_NAMES } from '@/lib/categories'
import { best, headline, isReady, okTools, pct, presentCategories, results, shortVersion, toolName, type ReadyResults } from '@/lib/results'
import { BENCHMARK_URL, REPO_URL } from '@/lib/site'
import { Pending } from './pending'
import { Scatter } from './scatter'

function heat(score: number): string {
  if (score < 0) return 'heat heat-neg'
  if (score < 0.15) return 'heat heat-0'
  if (score < 0.35) return 'heat heat-1'
  if (score < 0.55) return 'heat heat-2'
  if (score < 0.75) return 'heat heat-3'
  return 'heat heat-4'
}

function Lead({ r }: { r: ReadyResults }) {
  const h = headline(r)
  const any = r.strategies.find((s) => s.kind === 'vote' && s.id === 'vote-1')
  if (!h) return null
  const better = h.gain > 0.01
  return (
    <>
      <p className="lead">
        On test cases it was not tuned on, picking the best tool or vote for each kind of flaw scored{' '}
        <strong>{pct(h.router.overall.score)}</strong>. The best single tool, {h.tool.label}, scored{' '}
        <strong>{pct(h.tool.overall.score)}</strong>
        {better ? '' : ', so the swarm did not beat it here'}.
      </p>
      {any ? (
        <p>
          Simply reporting everything any tool found scored {pct(any.overall.score)}: it finds{' '}
          {pct(any.overall.tpr)} of real flaws but flags {pct(any.overall.fpr)} of safe code too. More tools only help
          when you use their agreement.
        </p>
      ) : null}
    </>
  )
}

function Findings({ r }: { r: ReadyResults }) {
  const h = headline(r)
  const cats = presentCategories(r)
  const tools = okTools(r)
  const ranked = [...r.strategies].sort((a, b) => b.overall.score - a.overall.score)
  const toolRows = r.strategies.filter((s) => s.kind === 'tool')
  const bestVote = best(r.strategies.filter((s) => s.kind === 'vote'))
  const failed = r.tools.filter((t) => t.status === 'failed')
  const chartRows = h ? [...r.strategies, { ...h.router, label: 'Per-category pick (held out)' }] : r.strategies
  return (
    <>
      {h ? (
        <dl className="stats">
          <div>
            <dt>Best single tool</dt>
            <dd>
              <span className="num">{pct(h.tool.overall.score)}</span>
              <span className="small">{h.tool.label}</span>
            </dd>
          </div>
          <div>
            <dt>Best vote</dt>
            <dd>
              <span className="num">{pct(h.vote.overall.score)}</span>
              <span className="small">{h.vote.label}</span>
            </dd>
          </div>
          <div>
            <dt>Per-category pick</dt>
            <dd>
              <span className="num">{pct(h.router.overall.score)}</span>
              <span className="small">best tool or vote for each kind of flaw</span>
            </dd>
          </div>
        </dl>
      ) : null}
      <p className="muted small">
        Scores are the OWASP Benchmark score: real flaws found minus safe code flagged, averaged over the{' '}
        {cats.length} kinds of flaw. 0% is what guessing gets and 100% is perfect. The three figures above are on
        the {r.heldOut.cases.toLocaleString('en-KE')} even-numbered test cases only, because the choices were made on
        the odd-numbered half.
      </p>

      <section className="section" aria-labelledby="map">
        <h2 id="map">Every tool and vote on one chart</h2>
        <p>Up is better and left is better. Points on the dashed line do no better than guessing.</p>
        <Scatter rows={chartRows} title="Real flaws found against safe code flagged, for each tool and vote" />
      </section>

      <section className="section" aria-labelledby="table">
        <h2 id="table">All results, best first</h2>
        <div className="table-wrap">
          <table>
            <caption className="visually-hidden">Benchmark score, flaws found, false alarms and precision for each tool and vote, on all test cases</caption>
            <thead>
              <tr>
                <th scope="col">Tool or vote</th>
                <th scope="col" className="num">Score</th>
                <th scope="col" className="num">Real flaws found</th>
                <th scope="col" className="num">Safe code flagged</th>
                <th scope="col" className="num">Reports that were real</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((s) => (
                <tr key={s.id}>
                  <th scope="row">
                    {s.label}
                    {s.kind === 'vote' ? <span className="badge">vote</span> : null}
                  </th>
                  <td className="num strong">{pct(s.overall.score)}</td>
                  <td className="num">{pct(s.overall.tpr)}</td>
                  <td className="num">{pct(s.overall.fpr)}</td>
                  <td className="num">{pct(s.overall.precision)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="section" aria-labelledby="agree">
        <h2 id="agree">When more tools agree, is the flaw more likely real?</h2>
        <p>
          For each test case, how many of the {tools.length} tools reported a flaw of the right kind, and how often
          that case really was vulnerable. This is the number the GitHub Action puts on every issue it reports.
        </p>
        <div className="table-wrap">
          <table>
            <caption className="visually-hidden">Share of test cases that were real flaws, by how many tools reported them</caption>
            <thead>
              <tr>
                <th scope="col">Tools that reported it</th>
                <th scope="col" className="num">Test cases</th>
                <th scope="col" className="num">Really vulnerable</th>
              </tr>
            </thead>
            <tbody>
              {r.agreement.map((a) => (
                <tr key={a.tools}>
                  <th scope="row">
                    {a.tools} of {tools.length}
                  </th>
                  <td className="num">{a.cases.toLocaleString('en-KE')}</td>
                  <td className="num strong">{a.cases ? pct(a.share) : 'none'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="section" aria-labelledby="kinds">
        <h2 id="kinds">Which tool is good at what</h2>
        <p>
          Benchmark score for each kind of flaw. No tool leads everywhere, which is why picking per kind of flaw can
          beat any single tool. The last column is the pick made on the odd-numbered half.
        </p>
        <div className="table-wrap">
          <table className="heatmap">
            <caption className="visually-hidden">Benchmark score by kind of flaw for each tool and the best vote</caption>
            <thead>
              <tr>
                <th scope="col">Kind of flaw</th>
                {toolRows.map((t) => (
                  <th key={t.id} scope="col" className="num">
                    {t.label}
                  </th>
                ))}
                <th scope="col" className="num">
                  {bestVote.label}
                </th>
                <th scope="col">Picked</th>
              </tr>
            </thead>
            <tbody>
              {cats.map((c) => (
                <tr key={c}>
                  <th scope="row">
                    {CATEGORY_NAMES[c]}
                    <span className="small muted"> {r.benchmark.categories[c].cases} cases</span>
                  </th>
                  {[...toolRows, bestVote].map((t) => (
                    <td key={t.id} className={`num ${heat(t.categories[c].score)}`}>
                      {pct(t.categories[c].score, 0)}
                    </td>
                  ))}
                  <td>{r.strategies.find((s) => s.id === r.heldOut.picks[c])?.label ?? toolName(r, r.heldOut.picks[c])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="section" aria-labelledby="ran">
        <h2 id="ran">The tools in this run</h2>
        <div className="table-wrap">
          <table>
            <caption className="visually-hidden">Each scanner, its version, and how many findings it reported</caption>
            <thead>
              <tr>
                <th scope="col">Tool</th>
                <th scope="col">Version</th>
                <th scope="col" className="num">Findings</th>
                <th scope="col" className="num">With a Benchmark kind</th>
              </tr>
            </thead>
            <tbody>
              {r.tools.map((t) => (
                <tr key={t.id}>
                  <th scope="row">
                    <a href={t.url} rel="noopener noreferrer">
                      {t.name}
                    </a>
                  </th>
                  <td className="mono">{t.status === 'ok' ? shortVersion(t.version) : <span className="badge warn">did not run</span>}</td>
                  <td className="num">{t.findings.toLocaleString('en-KE')}</td>
                  <td className="num">{t.mapped.toLocaleString('en-KE')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {failed.length ? (
          <p className="notice">
            {failed.map((t) => `${t.name} (${t.reason || 'no report'})`).join(', ')} did not produce a usable report in
            this run, so the votes use the other {tools.length} tools.
          </p>
        ) : null}
        <p className="muted small">
          Run on {new Date(r.generatedAt).toLocaleDateString('en-KE', { day: 'numeric', month: 'long', year: 'numeric' })}{' '}
          against Benchmark commit <span className="mono">{r.benchmark.commit.slice(0, 7)}</span>.{' '}
          <a href={`${REPO_URL}/actions/workflows/benchmark.yml`} rel="noopener noreferrer">
            See the run logs
          </a>
          .
        </p>
      </section>
    </>
  )
}

export default function Home() {
  const r = isReady(results) ? results : null
  return (
    <>
      <section className="hero">
        <p className="eyebrow">
          <a href={BENCHMARK_URL} rel="noopener noreferrer">
            OWASP Benchmark for Java
          </a>{' '}
          · {r ? `${r.benchmark.cases.toLocaleString('en-KE')} test cases` : '2,740 test cases'}
        </p>
        <h1>Five free security scanners, scored alone and as a swarm</h1>
        {r ? (
          <Lead r={r} />
        ) : (
          <p className="lead">
            Five free code scanners run on the same deliberately vulnerable Java app, where the right answer for every
            file is known. Each is scored on its own, then as a group.
          </p>
        )}
        <div className="actions">
          <Link className="button" href="/action">
            Use it in your repo
          </Link>
          <Link className="link-button" href="/method">
            How it is scored
          </Link>
        </div>
      </section>
      {r ? <Findings r={r} /> : <Pending />}
    </>
  )
}
