import fs from 'node:fs';
import path from 'node:path';
import type { FullConfig, FullResult, Reporter, Suite, TestCase } from '@playwright/test/reporter';

/*
 * Writes a small, readable summary of the run to test-status.json.
 * The test status page (test-status.html) reads this file and shows it.
 */

type Status = 'passed' | 'failed' | 'flaky' | 'skipped';

interface Options {
  outputFile?: string;
  // Friendly names for each Playwright project, shown as column headings on the status page
  projectLabels?: Record<string, string>;
}

interface Cell {
  status: Status;
  durationMs: number;
  error?: string;
}

interface Row {
  title: string;
  results: Record<string, Cell>;
}

const DEFAULT_LABELS: Record<string, string> = {
  chromium: 'Chrome',
  firefox: 'Firefox',
  webkit: 'Safari',
  'mobile-chrome': 'Pixel 7',
  'mobile-safari': 'iPhone 15',
};

// "nav links jump to their sections" -> "Nav links jump to their sections"
const sentenceCase = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// "homepage.spec.ts" -> "Homepage"
const fileTitle = (file: string) =>
  sentenceCase(
    path
      .basename(file)
      .replace(/\.(spec|test)\.[cm]?[jt]sx?$/, '')
      .replace(/[-_]/g, ' '),
  );

// Error messages contain terminal colour codes and can be long; keep the first useful line
const shortError = (message: string | undefined) => {
  if (!message) return undefined;
  const firstLine = message
    .replace(/\u001b\[[0-9;]*m/g, '')
    .split('\n')
    .map((line) => line.trim())
    .find(Boolean)
    ?.replace(/^Error:\s*/, ''); // Playwright prefixes messages with "Error:", which adds nothing here
  if (!firstLine) return undefined;
  return firstLine.length > 160 ? `${firstLine.slice(0, 157)}...` : firstLine;
};

const toStatus = (test: TestCase): Status => {
  switch (test.outcome()) {
    case 'expected':
      return 'passed';
    case 'flaky':
      return 'flaky';
    case 'skipped':
      return 'skipped';
    default:
      return 'failed';
  }
};

export default class StatusReporter implements Reporter {
  private readonly outputFile: string;
  private readonly labels: Record<string, string>;
  private config?: FullConfig;
  private rootSuite?: Suite;

  constructor(options: Options = {}) {
    this.outputFile = options.outputFile ?? 'test-status.json';
    this.labels = { ...DEFAULT_LABELS, ...options.projectLabels };
  }

  // Let the list/html reporters handle the terminal output
  printsToStdio() {
    return false;
  }

  onBegin(config: FullConfig, suite: Suite) {
    this.config = config;
    this.rootSuite = suite;
  }

  onEnd(result: FullResult) {
    const projectIds: string[] = [];
    const groups = new Map<string, { title: string; rows: Map<string, Row> }>();
    const totals = { passed: 0, failed: 0, flaky: 0, skipped: 0, total: 0 };

    for (const test of this.rootSuite?.allTests() ?? []) {
      const project = test.parent.project()?.name || 'default';
      if (!projectIds.includes(project)) projectIds.push(project);

      // titlePath is ['', project, file, ...describe blocks, test title]
      const titlePath = test.titlePath();
      const file = titlePath[2] ?? '';
      const describes = titlePath.slice(3, -1);

      const groupKey = `${file}::${describes.join('::')}`;
      if (!groups.has(groupKey)) {
        groups.set(groupKey, {
          title: describes.length ? describes.map(sentenceCase).join(' › ') : fileTitle(file),
          rows: new Map(),
        });
      }
      const rows = groups.get(groupKey)!.rows;
      if (!rows.has(test.title)) {
        rows.set(test.title, { title: sentenceCase(test.title), results: {} });
      }

      const status = toStatus(test);
      totals[status] += 1;
      totals.total += 1;

      const cell: Cell = {
        status,
        durationMs: test.results.reduce((sum, run) => sum + run.duration, 0),
      };
      if (status === 'failed') {
        cell.error = shortError(test.results.at(-1)?.error?.message);
      }
      rows.get(test.title)!.results[project] = cell;
    }

    const { GITHUB_SHA, GITHUB_SERVER_URL, GITHUB_REPOSITORY, GITHUB_RUN_ID } = process.env;
    const onGitHub = Boolean(GITHUB_SERVER_URL && GITHUB_REPOSITORY);

    const summary = {
      generatedAt: new Date().toISOString(),
      status: result.status, // 'passed' | 'failed' | 'timedout' | 'interrupted'
      durationMs: Math.round(result.duration),
      commit: GITHUB_SHA ?? null,
      commitUrl:
        onGitHub && GITHUB_SHA
          ? `${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/commit/${GITHUB_SHA}`
          : null,
      runUrl:
        onGitHub && GITHUB_RUN_ID
          ? `${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}`
          : null,
      projects: projectIds.map((id) => ({ id, label: this.labels[id] ?? id })),
      totals,
      groups: [...groups.values()].map((group) => ({
        title: group.title,
        tests: [...group.rows.values()],
      })),
    };

    const baseDir = this.config?.configFile ? path.dirname(this.config.configFile) : process.cwd();
    const outputPath = path.resolve(baseDir, this.outputFile);
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, `${JSON.stringify(summary, null, 2)}\n`);
  }
}
