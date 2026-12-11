// Shared helpers for the AIN-643 release acceptance checks (Test Agent).
// Only Node built-ins, git and npm are used, so the checks run at any `ref` without a build.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

export const PACKAGE = '@simeoncalixte/ensured-xds';
export const repo = new URL('../../../', import.meta.url);
export const repoPath = repo.pathname;

export const readJson = (relative) => JSON.parse(readFileSync(new URL(relative, repo), 'utf8'));

export const readText = (relative) => {
  const url = new URL(relative, repo);
  assert.ok(existsSync(url), `${relative} is missing at this ref`);
  return readFileSync(url, 'utf8');
};

/** Body of the `## <version>` section in RELEASE_NOTES.md, or fails naming the missing section. */
export const releaseNotesSection = (version) => {
  const notes = readText('RELEASE_NOTES.md');
  const lines = notes.split('\n');
  const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const start = lines.findIndex((line) => new RegExp(`^##\\s+${escaped}(\\s|$)`).test(line));
  assert.notEqual(
    start,
    -1,
    `RELEASE_NOTES.md has no "## ${version}" section (headings: ${lines
      .filter((l) => l.startsWith('## '))
      .join(' | ')})`,
  );
  const end = lines.findIndex((line, i) => i > start && /^##\s/.test(line));
  return lines.slice(start, end === -1 ? undefined : end).join('\n');
};

const npm = (args) =>
  execFileSync('npm', args, {
    cwd: repoPath,
    encoding: 'utf8',
    env: { ...process.env, NODE_AUTH_TOKEN: process.env.NODE_AUTH_TOKEN || 'proxy-injected' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

/** Published versions and dist-tags from the GitHub Packages registry (`.npmrc` scope). */
export const registry = () => {
  let out;
  try {
    out = npm(['view', PACKAGE, 'versions', 'dist-tags', '--json']);
  } catch (error) {
    assert.fail(
      `registry unreachable, so this check cannot run (not a release defect): ${String(error.stderr || error.message).slice(0, 400)}`,
    );
  }
  const parsed = JSON.parse(out);
  return { versions: parsed.versions, tags: parsed['dist-tags'] };
};

/** Downloads and unpacks the published tarball of `version` into a temp dir; returns its path. */
export const unpackPublished = (version, dir) => {
  const out = npm(['pack', `${PACKAGE}@${version}`, '--json', '--pack-destination', dir]);
  const { filename } = JSON.parse(out.slice(out.indexOf('[')))[0];
  execFileSync('tar', ['-xzf', `${dir}/${filename}`, '-C', dir]);
  return `${dir}/package`;
};

/** Compares 0.9.0-rc.N style versions; returns <0, 0, >0. */
export const compareRc = (a, b) => {
  const parse = (v) => {
    const m = /^(\d+)\.(\d+)\.(\d+)(?:-rc\.(\d+))?$/.exec(v);
    assert.ok(m, `unexpected version format ${v}`);
    return [+m[1], +m[2], +m[3], m[4] === undefined ? Infinity : +m[4]];
  };
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 4; i += 1) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  return 0;
};

/** True when `commit` is an ancestor of (or equal to) HEAD; fails if the object is not local. */
export const headContains = (commit) => {
  try {
    execFileSync('git', ['cat-file', '-e', `${commit}^{commit}`], {
      cwd: repoPath,
      stdio: 'ignore',
    });
  } catch {
    assert.fail(
      `commit ${commit} is not in this clone; fetch more history (git fetch --depth=200 origin <branch>) and re-run`,
    );
  }
  try {
    execFileSync('git', ['merge-base', '--is-ancestor', commit, 'HEAD'], {
      cwd: repoPath,
      stdio: 'ignore',
    });
    return true;
  } catch {
    return false;
  }
};
