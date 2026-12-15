// Saved styles, social handle extraction, style variations, and autonomous variation directive tests.
import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const TMP = mkdtempSync(join(tmpdir(), 'reelmimic-styles-'));
process.env.REELMIMIC_PROJECTS = TMP;

const J = await import('./jobs.ts');
const S = await import('./styles.ts');
after(() => rmSync(TMP, { recursive: true, force: true }));

describe('extractSocialHandle', () => {
  test('extracts @username from TikTok, Instagram, YouTube, X, and Threads URLs', () => {
    assert.equal(S.extractSocialHandle('https://www.tiktok.com/@juanperez/video/12345'), '@juanperez');
    assert.equal(S.extractSocialHandle('https://www.instagram.com/estudio_creativo/reel/ABC/'), '@estudio_creativo');
    assert.equal(S.extractSocialHandle('https://www.instagram.com/reel/ABC123/'), null);
    assert.equal(S.extractSocialHandle('https://www.youtube.com/@animaciones2d'), '@animaciones2d');
    assert.equal(S.extractSocialHandle('https://www.youtube.com/c/CanalDemo'), '@CanalDemo');
    assert.equal(S.extractSocialHandle('https://x.com/diseno_ai/status/999'), '@diseno_ai');
    assert.equal(S.extractSocialHandle('https://www.threads.net/@arturo.fx/post/1'), '@arturo.fx');
  });

  test('falls back to yt-dlp source_meta when URL is generic (e.g. /reel/ID)', () => {
    assert.equal(S.extractSocialHandle('https://www.instagram.com/reel/ABC123/', { source_meta: { uploader_id: 'creador_ig' } }), '@creador_ig');
    assert.equal(S.extractSocialHandle('https://www.youtube.com/watch?v=dQw4w9WgXcQ', { source_meta: { uploader: 'Studio Channel' } }), 'Studio Channel');
  });
});

describe('saved styles lifecycle', () => {
  test('saves from project with social handle + thumbnail, creates variation, applies with autoVary, and deletes', () => {
    const pid = 'proj-social-1';
    J.createJob({
      id: pid,
      title: 'Social demo',
      agent: 'antigravity',
      brief: 'Make a promo',
      lang: 'es',
      reference: { type: 'url', src: 'https://www.tiktok.com/@motion_lab/video/777' },
    });
    const aDir = join(J.dirOf(pid), 'analysis');
    mkdirSync(aDir, { recursive: true });
    writeFileSync(join(aDir, 'STYLE.md'), '# Motion Lab Style\nFast cuts.\n');
    writeFileSync(join(aDir, 'route.json'), JSON.stringify({ engine: 'three-2d', style: 'three-2d-motion', medium: '2d-vector' }));
    writeFileSync(join(aDir, 'sheet_scenes.jpg'), 'fake-jpg');

    const saved = S.saveStyleFromProject(pid);
    assert.equal(saved.name, '@motion_lab');
    assert.equal(saved.engine, 'three-2d');
    assert.equal(saved.engineFrozen, true);
    assert.ok(saved.thumb);
    assert.ok(S.styleThumbPath(saved.id));
    assert.ok(existsSync(join(S.STYLES_DIR(), saved.id, 'engine', 'three-2d', 'SNAPSHOT.json')));

    const varied = S.createStyleVariation(saved.id, { variation: 'Usar paleta neón y tipografía gruesa' });
    assert.equal(varied.parentStyleId, saved.id);
    assert.equal(varied.name, '@motion_lab (variación)');
    assert.equal(varied.engineFrozen, true);
    assert.ok(existsSync(join(S.STYLES_DIR(), varied.id, 'engine', 'three-2d', 'SNAPSHOT.json')));
    assert.equal(S.listStyles().length, 2);

    const pid2 = 'proj-reused-2';
    J.createJob({
      id: pid2,
      title: 'Reused',
      agent: 'antigravity',
      brief: 'New topic',
      lang: 'es',
      reference: { type: 'style', src: varied.id },
      savedStyle: { id: varied.id, name: varied.name, autoVary: true },
    });
    S.applyStyleToProject(varied.id, pid2, { autoVary: true, variation: 'Más partículas' });
    const appliedStyle = readFileSync(join(J.dirOf(pid2), 'analysis', 'STYLE.md'), 'utf8');
    assert.match(appliedStyle, /## Style Variation[\s\S]*Usar paleta neón/);
    assert.match(appliedStyle, /## Style Variation[\s\S]*Más partículas/);
    assert.match(appliedStyle, /## Autonomous Creative Variation/);
    assert.ok(existsSync(join(J.dirOf(pid2), 'analysis', 'route.json')));
    assert.ok(existsSync(join(J.dirOf(pid2), 'build', 'engine', 'three-2d', 'SNAPSHOT.json')));

    assert.equal(S.deleteStyle(varied.id), true);
    assert.equal(S.listStyles().length, 1);
  });

  test('qwen_tts_clone.py --status returns valid JSON status', () => {
    const py = process.env.PYTHON || 'python';
    const script = join(import.meta.dirname, '..', '..', '.claude', 'skills', 'video-clone', 'scripts', 'qwen_tts_clone.py');
    const r = spawnSync(py, [script, '--status'], { encoding: 'utf8', timeout: 15000 });
    if (r.error) return;
    assert.equal(r.status, 0, r.stderr);
    const data = JSON.parse(r.stdout.trim());
    assert.equal(data.modelId, 'Qwen/Qwen3-TTS-12Hz-1.7B-Base');
    assert.equal(typeof data.modelDownloaded, 'boolean');
    assert.ok(Array.isArray(data.missingPackages));
  });
});
