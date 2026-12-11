// Run against the already-built mock preview on port 3000; never rebuild mid-run.
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const scripts = [
  'audit-onboarding.cjs',
  'audit-backup.cjs',
  'audit-family-sessions.cjs',
  'audit-family-forms.cjs',
  'audit-family-challenge-results.cjs',
  'audit-family-points.cjs',
  'audit-family-challenge-list.cjs',
];
const output = 'docs/design/validation/final-interface/journeys.json';
const results = [];
for (const script of scripts) {
  const run = spawnSync(process.execPath, ['scripts/design/' + script], {
    env: process.env,
    encoding: 'utf8',
    timeout: 240000,
  });
  const row = {
    script,
    exitCode: run.status,
    passed: run.status === 0 && !run.error,
    stdout: run.stdout?.slice(-3000),
    stderr: run.stderr?.slice(-3000),
    error: run.error?.message,
  };
  results.push(row);
  fs.writeFileSync(output, JSON.stringify(results, null, 2));
  console.log(script, row.passed ? 'PASS' : 'FAIL');
}
if (results.some((row) => !row.passed)) process.exitCode = 1;
