// Local-first pipeline helpers: run deterministic Python/Node scripts directly from the server so Antigravity/Claude/Codex
// agents don't spend LLM turns and tokens just invoking motion_score.py, compare.py, or look.mts.
// Every helper is non-fatal: if an optional tool/file is missing (or in unit tests), the agent can still handle it.
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { sharedItems } from './review.ts';
import { aborted, spawnTool } from './runner.ts';
import { PY, ROOT, SCRIPTS, dirOf, log, readJSON } from './store.ts';
import type { Production } from './types.ts';

export function runLocal(id: string, bin: string, args: string[], name: string, detail: string, cwd = ROOT): Promise<boolean> {
  if (aborted(id)) return Promise.resolve(false);
  log(id, { type: 'tool', name, detail });
  return new Promise((resolve) => {
    const p = spawnTool(id, bin, args, { cwd, env: { ...process.env, PYTHONIOENCODING: 'utf-8' }, stdio: 'ignore' });
    p.on('error', () => resolve(false));
    p.on('close', (code) => resolve(code === 0));
  });
}

/** Pre-compile Motion Score IR from the reference fingerprint before the director's setup turn. */
export async function runLocalMotionScore(id: string): Promise<void> {
  const d = dirOf(id);
  const fp = join(d, 'analysis', 'fingerprint.json');
  const plan = join(d, 'plan.json');
  const scoreOut = join(d, 'build', 'score');
  if (!existsSync(fp) || !existsSync(plan) || existsSync(join(scoreOut, 'score.js'))) return;
  mkdirSync(scoreOut, { recursive: true });
  const script = join(SCRIPTS, 'motion_score.py');
  const ok = await runLocal(id, PY, [script, 'from-ref', d, '--out', scoreOut], 'motion_score.py', 'from-ref (local)');
  if (ok) await runLocal(id, PY, [script, 'compile', scoreOut, '--out', join(scoreOut, 'score.js')], 'motion_score.py', 'compile (local)');
}

/** Pre-generate contact sheet + black/frozen scan after assembly so the critic inspects it without running look.mts. */
export async function runLocalLook(id: string): Promise<void> {
  const d = dirOf(id), video = join(d, 'out', 'video.mp4');
  if (!existsSync(video)) return;
  await runLocal(id, process.execPath, ['--disable-warning=ExperimentalWarning', join(ROOT, '.claude', 'harness', 'look.mts'), video], 'look.mts', 'out/video.mp4 (local)');
}

/** Pre-compute shot-by-shot comparison and style_distance.json before the final critic turn. */
export async function runLocalCompare(id: string): Promise<void> {
  const d = dirOf(id), video = join(d, 'out', 'video.mp4');
  const ref = existsSync(join(d, 'analysis', 'proxy.mp4')) ? join(d, 'analysis', 'proxy.mp4') : join(d, 'analysis', 'source.mp4');
  if (!existsSync(video) || !existsSync(ref)) return;
  await runLocal(id, PY, [join(SCRIPTS, 'compare.py'), d, '--video', video], 'compare.py', 'style_distance (local)');
}

/** Pre-fetch plan.json `to_fetch` assets locally; returns true only if every item succeeded. */
export async function runLocalPreAssets(id: string): Promise<boolean> {
  const d = dirOf(id);
  if (!existsSync(join(d, 'plan.json'))) return false;
  const ok = await runLocal(id, PY, [join(SCRIPTS, 'local_assets.py'), d], 'local_assets.py', 'pre_assets (local)');
  if (!ok) return false;
  const fetched = readJSON<{ status?: string }[]>(join(d, 'assets', 'fetched.json'));
  return Array.isArray(fetched) && fetched.every((x) => x && x.status === 'fetched');
}

/** Assemble the final MP4 locally when no shared fixes are pending and production.json declares `assemble` (or render.mjs). */
export async function runLocalAssemble(id: string): Promise<boolean> {
  const d = dirOf(id), shotsDir = join(d, 'out', 'check', 'shots');
  if (existsSync(shotsDir)) {
    for (const f of readdirSync(shotsDir)) {
      if (f.endsWith('.fixes.json') && sharedItems(readJSON(join(shotsDir, f))).length > 0) return false;
    }
  }
  const prod = readJSON<Production>(join(d, 'build', 'production.json'));
  const outVideo = join(d, 'out', 'video.mp4');
  mkdirSync(join(d, 'out'), { recursive: true });
  const t0 = Date.now();

  if (prod?.assemble && (prod.assemble.cmd || prod.assemble.args?.length)) {
    const cwd = join(d, prod.assemble.cwd || 'build');
    const [bin, ...args] = prod.assemble.args?.length ? prod.assemble.args : prod.assemble.cmd!.trim().split(/\s+/);
    if (!(await runLocal(id, bin, args, 'assemble', `${bin} ${args.join(' ')} (local)`, cwd))) return false;
  } else if (existsSync(join(d, 'build', 'render.mjs'))) {
    const cwd = join(d, 'build');
    const okFrames = await runLocal(id, process.execPath, ['render.mjs', '--frames', '--workers=2'], 'render.mjs', '--frames (local)', cwd);
    if (!okFrames) return false;
    const okEncode = await runLocal(id, process.execPath, ['render.mjs', '--encode', '--out=../out/video.mp4'], 'render.mjs', '--encode (local)', cwd);
    if (!okEncode) return false;
  } else {
    return false;
  }

  return existsSync(outVideo) && statSync(outVideo).size > 0 && statSync(outVideo).mtimeMs >= t0 - 1000;
}

/** Pre-generate critic overview sheet & peak comparison strips locally before the critique turn. */
export async function runLocalCriticPrep(id: string): Promise<void> {
  const d = dirOf(id);
  if (!existsSync(join(d, 'out', 'video.mp4'))) return;
  await runLocal(id, PY, [join(SCRIPTS, 'local_critic_prep.py'), d], 'local_critic_prep.py', 'critic overview & peaks (local)');
}
