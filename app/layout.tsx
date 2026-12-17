import type { Metadata, Viewport } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'
import { BENCHMARK_URL, REPO_URL, SITE_NAME } from '@/lib/site'
import { Nav } from './nav'
import './globals.css'

export const metadata: Metadata = {
  title: { default: `${SITE_NAME}: five free security scanners, scored alone and together`, template: `%s | ${SITE_NAME}` },
  description:
    'Semgrep, CodeQL, FindSecBugs, Bearer and OpenTaint run on the OWASP Benchmark, where every answer is known. Each is scored alone, then as votes and as a per-category pick, with a GitHub Action that merges their reports.',
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#151a1f' },
  ],
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Reading headers makes every page render per request, which the CSP nonce requires.
  await headers()
  return (
    <html lang="en-KE">
      <body>
        <a className="skip-link" href="#main">
          Skip to main content
        </a>
        <header className="site-header">
          <div className="wrap">
            <Link className="brand" href="/">
              <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
                <rect width="32" height="32" rx="7" fill="var(--accent)" />
                <path d="M10 11 22 11 16 21Z" fill="none" stroke="var(--accent-text)" strokeWidth="1.6" />
                <circle cx="10" cy="11" r="3" fill="var(--accent-text)" />
                <circle cx="22" cy="11" r="3" fill="var(--accent-text)" />
                <circle cx="16" cy="21" r="3" fill="var(--accent-text)" />
              </svg>
              {SITE_NAME}
            </Link>
            <Nav />
          </div>
        </header>
        <main id="main" className="wrap" tabIndex={-1}>
          {children}
        </main>
        <footer className="site-footer">
          <div className="wrap">
            <div>
              <p>
                <strong>Test data:</strong> the{' '}
                <a href={BENCHMARK_URL} rel="noopener noreferrer">
                  OWASP Benchmark for Java
                </a>
                , a deliberately vulnerable app made for scoring scanners. Nothing real is scanned.
              </p>
              <p>Built by Erick Muteti. Code MIT licensed. Each scanner keeps its own licence.</p>
            </div>
            <ul className="footer-links" aria-label="Project links">
              <li>
                <a href={REPO_URL} rel="noopener noreferrer">
                  Source code
                </a>
              </li>
              <li>
                <Link href="/method">How it works</Link>
              </li>
              <li>
                <a href={`${REPO_URL}/actions/workflows/benchmark.yml`} rel="noopener noreferrer">
                  Benchmark runs
                </a>
              </li>
            </ul>
          </div>
        </footer>
      </body>
    </html>
  )
}
