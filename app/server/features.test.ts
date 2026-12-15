import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const TMP = mkdtempSync(join(tmpdir(), 'reelmimic-feat-'));
process.env.REELMIMIC_PROJECTS = TMP;

const { createJob, deleteJob, listJobs, selectEngine } = await import('./jobs.ts');
const { dirOf } = await import('./store.ts');
const { checkFile } = await import('./contract.ts');

after(() => {
  rmSync(TMP, { recursive: true, force: true });
});

describe('deleteJob, selectEngine, route candidates, and neural voiceover', () => {
  it('deletes a project and removes all created files and list entry', async () => {
    const id = 'test-del-1';
    createJob({
      id,
      title: 'Delete Me',
      agent: 'antigravity',
      brief: 'Test brief',
      reference: { type: 'url', src: 'https://example.com/v.mp4' },
    });
    const d = dirOf(id);
    mkdirSync(join(d, 'build'), { recursive: true });
    writeFileSync(join(d, 'build', 'artifact.txt'), 'temp');
    assert.equal(existsSync(d), true);
    assert.equal(listJobs().some((j) => j.id === id), true);

    const ok = await deleteJob(id);
    assert.equal(ok, true);
    assert.equal(existsSync(d), false);
    assert.equal(listJobs().some((j) => j.id === id), false);
  });

  it('validates route.json candidates while keeping backward compatibility', () => {
    assert.deepEqual(checkFile('analysis/route.json', JSON.stringify({ engine: 'hyperframes', style: 'motion-graphics' })), []);
    assert.deepEqual(checkFile('analysis/route.json', JSON.stringify({
      engine: 'three-2d',
      style: 'three-2d-motion',
      candidates: [
        { engine: 'three-2d', style: 'three-2d-motion', similarity: 94, recommended: true, why: 'Strong 2D depth' },
        { engine: 'hyperframes', style: 'motion-graphics', similarity: 82, recommended: false },
      ],
    })), []);
  });

  it('switches production skill and preserves highest-similarity recommendation', () => {
    const id = 'test-eng-1';
    createJob({
      id,
      title: 'Engine Switch',
      agent: 'antigravity',
      brief: 'Test brief',
      reference: { type: 'url', src: 'https://example.com/v.mp4' },
    });
    const d = dirOf(id);
    writeFileSync(join(d, 'analysis', 'route.json'), JSON.stringify({
      engine: 'three-2d',
      style: 'three-2d-motion',
      confidence: 0.94,
      candidates: [
        { engine: 'three-2d', style: 'three-2d-motion', similarity: 94, recommended: true, why: 'Best match' },
        { engine: 'hyperframes', style: 'motion-graphics', similarity: 81, recommended: false, why: 'Vector fallback' },
      ],
    }));
    writeFileSync(join(d, 'plan.json'), JSON.stringify({ title: 'Engine Switch', version: 1, engine: 'three-2d', style: 'three-2d-motion' }));

    const snap = selectEngine(id, 'hyperframes');
    const route = JSON.parse(readFileSync(join(d, 'analysis', 'route.json'), 'utf8'));
    const plan = JSON.parse(readFileSync(join(d, 'plan.json'), 'utf8'));

    assert.equal(route.engine, 'hyperframes');
    assert.equal(route.style, 'motion-graphics');
    assert.ok(Math.abs(route.confidence - 0.81) < 1e-6);
    assert.equal(route.candidates.find((c: { engine: string }) => c.engine === 'three-2d').recommended, true);
    assert.equal(plan.engine, 'hyperframes');
    assert.equal((snap.route as { engine?: string }).engine, 'hyperframes');
  });

  it('persists Qwen3-TTS-12Hz-1.7B-CustomVoice config on Job', () => {
    const id = 'test-tts-1';
    const job = createJob({
      id,
      title: 'Neural Voice',
      agent: 'antigravity',
      brief: 'Spanish narration',
      lang: 'es',
      reference: { type: 'url', src: 'https://example.com/v.mp4' },
      voiceover: {
        engine: 'qwen3-tts-custom',
        model: 'Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice',
        speaker: 'Aiden',
        language: 'Spanish',
        instruct: 'Warm and energetic',
      },
    });
    assert.equal(job.voiceover?.model, 'Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice');
    assert.equal(job.voiceover?.speaker, 'Aiden');
    assert.equal(job.voiceover?.language, 'Spanish');
  });
});
