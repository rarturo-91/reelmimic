// Local Qwen3-TTS (Base voice cloning & CustomVoice neural speakers) status check and automatic background downloader.
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { PY, ROOT, SCRIPTS } from './store.ts';
import type { QwenTtsStatus, QwenTtsVariant } from '../shared/types.ts';

const MODEL_IDS: Record<QwenTtsVariant, string> = {
  base: 'Qwen/Qwen3-TTS-12Hz-1.7B-Base',
  custom: 'Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice',
};
const SCRIPT = () => join(SCRIPTS, 'qwen_tts_clone.py');

interface DownloadTracker {
  state: 'idle' | 'downloading' | 'ready' | 'error';
  message: string;
  inFlight: Promise<{ ok: boolean; error?: string }> | null;
}

const trackers = new Map<QwenTtsVariant, DownloadTracker>();
function getTracker(variant: QwenTtsVariant): DownloadTracker {
  let t = trackers.get(variant);
  if (!t) {
    t = { state: 'idle', message: '', inFlight: null };
    trackers.set(variant, t);
  }
  return t;
}

export async function getQwenTtsStatus(variant: QwenTtsVariant = 'base'): Promise<QwenTtsStatus> {
  const modelId = MODEL_IDS[variant] || MODEL_IDS.base;
  const tracker = getTracker(variant);
  const probed = await new Promise<{ modelId: string; modelDownloaded: boolean; depsInstalled: boolean; missingPackages: string[] }>((resolve) => {
    const p = spawn(PY, [SCRIPT(), '--status', '--model', variant], { cwd: ROOT, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
    let out = '';
    p.stdout.on('data', (d) => { out += String(d); });
    p.on('error', () => resolve({ modelId, modelDownloaded: false, depsInstalled: false, missingPackages: ['python'] }));
    p.on('close', (code) => {
      if (code === 0) {
        try { return resolve(JSON.parse(out.trim())); } catch {}
      }
      resolve({ modelId, modelDownloaded: false, depsInstalled: false, missingPackages: ['qwen_tts'] });
    });
  });

  const state = tracker.state === 'downloading'
    ? 'downloading'
    : probed.modelDownloaded
      ? 'ready'
      : tracker.state === 'error'
        ? 'error'
        : 'idle';

  return {
    state,
    modelId: probed.modelId || modelId,
    modelDownloaded: probed.modelDownloaded,
    depsInstalled: probed.depsInstalled,
    missingPackages: probed.missingPackages || [],
    ...(tracker.message ? { message: tracker.message } : {}),
  };
}

export function ensureQwenTtsModel(variant: QwenTtsVariant = 'base', onLog?: (line: string) => void): Promise<{ ok: boolean; error?: string }> {
  const tracker = getTracker(variant);
  const modelId = MODEL_IDS[variant] || MODEL_IDS.base;
  if (tracker.inFlight) return tracker.inFlight;
  tracker.inFlight = (async () => {
    const st = await getQwenTtsStatus(variant);
    if (st.modelDownloaded) {
      tracker.state = 'ready';
      tracker.message = '';
      return { ok: true };
    }
    tracker.state = 'downloading';
    tracker.message = `Downloading ${modelId}…`;
    return await new Promise<{ ok: boolean; error?: string }>((resolve) => {
      const p = spawn(PY, [SCRIPT(), '--download', '--model', variant], { cwd: ROOT, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
      let lastErr = '';
      const push = (d: unknown, isErr = false) => {
        for (const l of String(d).split('\n').map((x) => x.trim()).filter(Boolean)) {
          if (isErr) lastErr = l;
          onLog?.(l);
        }
      };
      p.stdout.on('data', (d) => push(d, false));
      p.stderr.on('data', (d) => push(d, true));
      p.on('error', (e) => {
        tracker.state = 'error';
        tracker.message = e.message;
        resolve({ ok: false, error: e.message });
      });
      p.on('close', (code) => {
        if (code === 0) {
          tracker.state = 'ready';
          tracker.message = '';
          resolve({ ok: true });
        } else {
          tracker.state = 'error';
          tracker.message = lastErr || `Download exited with code ${code}`;
          resolve({ ok: false, error: tracker.message });
        }
      });
    });
  })().finally(() => { tracker.inFlight = null; });
  return tracker.inFlight;
}
