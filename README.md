# Security Swarm

Five free security scanners run on the [OWASP Benchmark for Java](https://owasp.org/www-project-benchmark/), where the right answer for every test case is known. Each tool is scored on its own, then as votes ("at least *k* of the tools agree") and as a per-category pick, and the results are published at **https://security-swarm.vercel.app**.

The repository also ships a **GitHub Action** that merges the reports of any scanners you run into one SARIF log, and puts on each issue how many tools found it.

| Tool | Kind | Licence |
| --- | --- | --- |
| [Semgrep CE](https://github.com/semgrep/semgrep) | Source patterns and dataflow | LGPL-2.1 engine |
| [CodeQL](https://codeql.github.com) | Taint tracking over a code database | Free for open source and research |
| [SpotBugs with FindSecBugs](https://find-sec-bugs.github.io) | Bytecode patterns | LGPL-3.0 |
| [Bearer CLI](https://github.com/bearer/bearer) | Data security rules | Elastic License 2.0 |
| [OpenTaint](https://github.com/seqra/opentaint) | Interprocedural taint analysis | See its repository |

## How the score works

A finding counts for a test case when it points into that case's file and its CWE number matches the case's kind of flaw, which is how the Benchmark's own scorecards match tools. The score is the Benchmark's: real flaws found minus safe code flagged, per kind of flaw, then averaged. 0% is guessing, 100% is perfect.

The per-category pick chooses, for each kind of flaw, the single tool or vote that did best on the odd-numbered test cases, and is scored on the even-numbered ones only. The best single tool and best vote are chosen and scored the same way, so the comparison does not flatter the swarm.

## Use the Action

```yaml
- uses: ericx00/security-swarm@main
  with:
    reports: semgrep.sarif codeql/*.sarif   # SARIF, SpotBugs XML or *.bearer.json
    output: swarm.sarif                     # default
    min-agreement: 1                        # leave out issues fewer tools report
```

It groups findings in the same file, within five lines, with the same kind of flaw (matched by CWE), and needs no install, account or key. See [the site](https://security-swarm.vercel.app/action) for a full workflow.

## Run it yourself

```bash
npm ci
npm test
# Score a folder of reports against the Benchmark answer key
node scripts/score.ts --expected path/to/expectedresults-1.2.csv --reports reports/ --benchmark-commit <sha>
# Merge reports
node scripts/merge.ts --out swarm.sarif reports/*.sarif reports/*.xml
```

Node 22.18 or newer runs the TypeScript scripts directly. The full benchmark runs in [`.github/workflows/benchmark.yml`](.github/workflows/benchmark.yml), monthly and on demand, and commits `data/results.json`, which redeploys the site.

| Path | What it is |
| --- | --- |
| `lib/findings.ts` | Reads SARIF, SpotBugs XML and Bearer JSON into one finding shape |
| `lib/categories.ts` | Benchmark kinds of flaw and the CWE numbers and bug types that match them |
| `lib/score.ts` | Benchmark scoring, votes, the held-out per-category pick and the agreement table |
| `lib/merge.ts` | Clustering and SARIF output for the Action |
| `app/` | The Next.js site |

## Limits

The Benchmark is small, made-up servlet code, and tool makers know it. Scores say how a tool does on this app, not which tool is best for yours. There is no AI step: a model that checks each finding can cut false alarms, but it costs money per run, so it stays out until it can be measured on a budget.

## Licence

MIT for this code. Each scanner keeps its own licence, and the OWASP Benchmark is GPL-2.0; it is checked out at run time and not copied here.
