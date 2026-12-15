// Local QA gate for the final film: motion_check.py measures what a viewer sees at once (black frames, a long freeze, a hard
// cut to black at the end). Those defects need no model to be found, so they go straight to the fix step as must-fix items and
// the critic turn is not spent on them. Everything it reports is deterministic; judgement calls stay with the critic.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { runLocal } from './local-ops.ts';
import { PY, SCRIPTS, dirOf, readJSON } from './store.ts';
import type { Plan } from '../shared/types.ts';

export interface MotionReport {
  fps?: number; frames?: number;
  freezes?: { from: number; to: number; s: number }[];
  black?: { from: number; to: number }[];
  end_hard_cut_to_black?: boolean;
}
export interface LocalDefect { shot?: string; time?: number; issue: string; fix: string }

export const FREEZE_DEFECT_S = 4;   // a stretch this long with nothing moving is a stopped render, not a held pose

const shotAt = (plan: Plan | null, t: number) => ((plan?.shots || []) as { id?: string; start_s?: number; end_s?: number }[])
  .find((s) => s.id && s.start_s != null && s.end_s != null && t >= s.start_s - 1e-6 && t < s.end_s)?.id;

export function defectsFromMotion(m: MotionReport | null, plan: Plan | null = null): LocalDefect[] {
  if (!m) return [];
  const out: LocalDefect[] = [], fps = m.fps || 24, dur = m.frames ? m.frames / fps : Infinity;
  for (const b of m.black || []) {
    if (b.to >= dur - 0.15) continue;   // the end fade is a house standard; a hard cut at the end is reported separately
    out.push({ shot: shotAt(plan, b.from), time: b.from, issue: `Black picture ${b.from.toFixed(2)}–${b.to.toFixed(2)} s inside the film (measured)`, fix: 'Find the shot that renders black here (a missing layer, a bad time or an asset that failed to load) and fix it' });
  }
  for (const z of m.freezes || []) {
    if (z.s < FREEZE_DEFECT_S) continue;
    out.push({ shot: shotAt(plan, z.from), time: z.from, issue: `Picture frozen for ${z.s} s (${z.from.toFixed(2)}–${z.to.toFixed(2)} s, measured)`, fix: 'Something stopped moving: check the shot time mapping and the camera / character motion for that stretch' });
  }
  if (m.end_hard_cut_to_black) out.push({ time: dur === Infinity ? undefined : dur, issue: 'The film ends with a hard cut to black (measured)', fix: 'Fade out over at least 0.4 s and fade the captions with it' });
  return out;
}

/** Runs motion_check.py on out/video.mp4 and returns the deterministic defects. ran=false: no data (no video or the tool failed). */
export async function localGate(id: string): Promise<{ ran: boolean; defects: LocalDefect[] }> {
  const d = dirOf(id), video = join(d, 'out', 'video.mp4'), outDir = join(d, 'out', 'check', 'motion'), report = join(outDir, 'motion.json');
  if (!existsSync(video)) return { ran: false, defects: [] };
  const ok = await runLocal(id, PY, [join(SCRIPTS, 'motion_check.py'), video, '--out', outDir], 'motion_check.py', 'out/video.mp4 (local gate)');
  if (!ok) return { ran: false, defects: [] };
  return { ran: true, defects: defectsFromMotion(readJSON<MotionReport>(report), readJSON<Plan>(join(d, 'plan.json'))) };
}
