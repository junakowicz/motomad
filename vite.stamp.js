import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { join } from 'node:path';

// Which version is this? Writes <meta name="build" content="code|time|changed">
// into the page: the last commit and when it was made, or, with changes that are
// not committed yet, when the newest of them was saved. The dev server asks
// again on every load of the page, a build once. Shown by src/ui/Version.jsx.
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const two = (n) => String(n).padStart(2, '0');
const GAME = ['src', 'public', 'index.html']; // what makes a difference to somebody playing

export function stamp(root = process.cwd()) {
  const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const local = (d) => `${d.getDate()} ${MONTHS[d.getMonth()]} ${two(d.getHours())}:${two(d.getMinutes())}`;
  try {
    const [code, at] = git('log', '-1', '--abbrev=7', '--format=%h|%cI').trim().split('|');
    const files = git('status', '--porcelain', '-z', '--untracked-files=all', '--no-renames', '--', ...GAME).split('\0').filter(Boolean).map((l) => l.slice(3));
    const saved = files.map((f) => { try { return statSync(join(root, f)).mtimeMs; } catch { return 0; } });
    if (files.length) return { code, time: local(new Date(Math.max(...saved) || Date.now())), changed: true };
    const [, m, d, t] = at.match(/^\d+-(\d+)-(\d+)T(\d+:\d+)/); // as the clock on the wall said where it was made, wherever it is built
    return { code, time: `${+d} ${MONTHS[m - 1]} ${t}`, changed: false };
  } catch { // no history around
    return { code: (process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 7) || 'unknown', time: local(new Date()), changed: false };
  }
}

export default function versionStamp() {
  let root;
  return {
    name: 'version-stamp',
    configResolved(c) { root = c.root; },
    transformIndexHtml() { const s = stamp(root); return [{ tag: 'meta', attrs: { name: 'build', content: `${s.code}|${s.time}|${s.changed ? 1 : ''}` }, injectTo: 'head' }]; },
  };
}
