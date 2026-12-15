// The one entry point for every Claude Code hook (.claude/settings.json): `node dispatch.mjs pre|post|stop`.
// Reads the event, answers the common case on the fast path (./fast.mjs: no TypeScript, no module graph), and only
// otherwise loads the handler — with Node's compile cache on, so even that skips re-stripping and re-compiling the
// .mts files after the first run. Measured per call on Windows (median of 15): 99 ms before → see docs/HARNESS.md.
import module from 'node:module';
import { drainNotes, markStart, needsHandler, normalizeAgyEvent } from './fast.mjs';

const kind = /** @type {'pre' | 'post' | 'stop' | 'pre-inv'} */ (process.argv[2]);
const agy = process.argv.includes('--agy');
let raw = '';
for await (const chunk of process.stdin) raw += chunk;
let e = null;
try { e = JSON.parse(raw || '{}'); } catch {}

if (kind === 'pre-inv') {
  const notes = drainNotes(e?.conversationId ?? e?.session_id);
  process.stdout.write(JSON.stringify(notes.length ? { injectSteps: [{ systemMessage: { systemMessage: notes.join('\n') } }] } : {}));
  process.exit(0);
}

const ev = agy ? normalizeAgyEvent(e) : e;
if (kind === 'pre') markStart(ev);
if (needsHandler(kind, ev)) {
  module.enableCompileCache?.();
  const [{ respond }, { handle }] = await Promise.all([
    import('../lib/hook.mts'),
    import(kind === 'pre' ? './pre-tool-use.mts' : kind === 'post' ? './post-tool-use.mts' : './stop.mts'),
  ]);
  await respond({ pre: 'pre-tool-use', post: 'post-tool-use', stop: 'stop' }[kind] ?? String(kind), raw, handle, { agy, normalized: ev });
} else if (agy) {
  process.stdout.write(kind === 'pre' ? '{"decision":"allow"}' : '{}');
}
process.exit(0);
