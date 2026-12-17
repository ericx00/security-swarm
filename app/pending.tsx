import { REPO_URL } from '@/lib/site'

export function Pending() {
  return (
    <div className="paused" role="status">
      <h3>The first benchmark run has not finished yet</h3>
      <p>
        The five scanners run in GitHub Actions on the OWASP Benchmark, and the scores are committed back to the
        repository. Once a run finishes, this page fills in by itself.
      </p>
      <p>
        <a href={`${REPO_URL}/actions/workflows/benchmark.yml`} rel="noopener noreferrer">
          See the benchmark runs
        </a>
      </p>
    </div>
  )
}
