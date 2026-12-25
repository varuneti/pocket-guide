// Replaces the gh-pages branch with dist/ (encrypted output only) as a single commit,
// so the branch never keeps older versions of the data.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const git = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();

const tracked = git(['ls-files']).split('\n').filter((f) => /^private\/|\.pdf$|passphrase|DATA_NOTES|prompt|(^|\/)trip\.json$/i.test(f));
if (tracked.length) { console.error('Stop: private files are tracked by git:\n' + tracked.join('\n')); process.exit(1); }
if (!existsSync('dist/data.json') || !existsSync('dist/sw.js')) { console.error('Run npm run build first.'); process.exit(1); }

const dir = mkdtempSync(join(tmpdir(), 'pages-'));
try {
  git(['fetch', 'origin', 'gh-pages']);
  const live = git(['rev-parse', 'FETCH_HEAD']);
  git(['worktree', 'add', '--detach', dir, live]);
  for (const f of readdirSync(dir)) if (f !== '.git') rmSync(join(dir, f), { recursive: true });
  cpSync('dist', dir, { recursive: true });
  git(['add', '-A'], dir);
  const commit = git(['commit-tree', git(['write-tree'], dir), '-m', process.env.PUBLISH_MESSAGE || 'Publish'], dir);
  git(['push', `--force-with-lease=gh-pages:${live}`, 'origin', `${commit}:refs/heads/gh-pages`], dir);
  console.log('Published. GitHub usually takes a minute or two to serve it.');
} finally {
  git(['worktree', 'remove', '--force', dir]);
}
