// Local Qwen3-TTS-12Hz-1.7B-Base model status check and automatic background downloader.
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { PY, ROOT, SCRIPTS } from './store.ts';
import type { QwenTtsStatus } from '../shared/types.ts';

const MODEL_ID = 'Qwen/Qwen3-TTS-12Hz-1.7B-Base';
const SCRIPT = () => join(SCRIPTS, 'qwen_tts_clone.py');

let downloadState: 'idle' | 'downloading' | 'ready' | 'error' = 'idle';
let downloadMessage = '';
let inFlight: Promise<{ ok: boolean; error?: string }> | null = null;

export async function getQwenTtsStatus(): Promise<QwenTtsStatus> {
  const probed = await new Promise<{ modelId: string; modelDownloaded: boolean; depsInstalled: boolean; missingPackages: string[] }>((resolve) => {
    const p = spawn(PY, [SCRIPT(), '--status'], { cwd: ROOT, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
    let out = '';
    p.stdout.on('data', (d) => { out += String(d); });
    p.on('error', () => resolve({ modelId: MODEL_ID, modelDownloaded: false, depsInstalled: false, missingPackages: ['python'] }));
    p.on('close', (code) => {
      if (code === 0) {
        try { return resolve(JSON.parse(out.trim())); } catch {}
      }
      resolve({ modelId: MODEL_ID, modelDownloaded: false, depsInstalled: false, missingPackages: ['qwen_tts'] });
    });
  });

  const state = downloadState === 'downloading'
    ? 'downloading'
    : probed.modelDownloaded
      ? 'ready'
      : downloadState === 'error'
        ? 'error'
        : 'idle';

  return {
    state,
    modelId: probed.modelId || MODEL_ID,
    modelDownloaded: probed.modelDownloaded,
    depsInstalled: probed.depsInstalled,
    missingPackages: probed.missingPackages || [],
    ...(downloadMessage ? { message: downloadMessage } : {}),
  };
}

export function ensureQwenTtsModel(onLog?: (line: string) => void): Promise<{ ok: boolean; error?: string }> {
  if (inFlight) return inFlight;
  inFlight = (async () => {
    const st = await getQwenTtsStatus();
    if (st.modelDownloaded) {
      downloadState = 'ready';
      downloadMessage = '';
      return { ok: true };
    }
    downloadState = 'downloading';
    downloadMessage = `Downloading ${MODEL_ID}…`;
    return await new Promise<{ ok: boolean; error?: string }>((resolve) => {
      const p = spawn(PY, [SCRIPT(), '--download'], { cwd: ROOT, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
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
        downloadState = 'error';
        downloadMessage = e.message;
        resolve({ ok: false, error: e.message });
      });
      p.on('close', (code) => {
        if (code === 0) {
          downloadState = 'ready';
          downloadMessage = '';
          resolve({ ok: true });
        } else {
          downloadState = 'error';
          downloadMessage = lastErr || `Download exited with code ${code}`;
          resolve({ ok: false, error: downloadMessage });
        }
      });
    });
  })().finally(() => { inFlight = null; });
  return inFlight;
}
