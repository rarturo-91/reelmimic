// Saved styles library: persists reusable style packages under projects/_styles/<id>/ so future videos can skip
// reference analysis & styling, apply user-defined variations, or run with autonomous creative variations.
import { appendFileSync, copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { PROJECTS, ROOT, dirOf, load, now, readJSON } from './store.ts';
import type { SavedStyle } from '../shared/types.ts';

export const STYLES_DIR = () => join(PROJECTS, '_styles');
const styleDir = (id: string) => join(STYLES_DIR(), id);
const slug = () => 'style-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 6);

const ANALYSIS_FILES = ['STYLE.md', 'route.json', 'peaks.json', 'report.json', 'fingerprint.json', 'sheet_1fps.jpg', 'sheet_scenes.jpg'];
const RESERVED_IG = new Set(['reel', 'reels', 'p', 'tv', 'stories', 'explore', 'accounts', 'share']);
const RESERVED_X = new Set(['i', 'home', 'explore', 'search', 'intent', 'share', 'hashtag']);

function writeMeta(id: string, meta: SavedStyle) {
  const f = join(styleDir(id), 'meta.json'), tmp = `${f}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(meta, null, 2));
  renameSync(tmp, f);
}

/** Extract a clean @username handle from a social media URL (TikTok, Instagram, YouTube, X, Threads) or yt-dlp source_meta. */
export function extractSocialHandle(url?: string, report?: Record<string, unknown> | null): string | null {
  const u = (url || '').trim();
  if (u) {
    let m = u.match(/tiktok\.com\/@([^/?#]+)/i);
    if (m) return `@${m[1]}`;
    m = u.match(/instagram\.com\/([^/?#]+)/i);
    if (m && !RESERVED_IG.has(m[1].toLowerCase())) return `@${m[1].replace(/^@/, '')}`;
    m = u.match(/(?:youtube\.com|youtu\.be)\/@([^/?#]+)/i) || u.match(/youtube\.com\/(?:c|user)\/([^/?#]+)/i);
    if (m) return `@${m[1].replace(/^@/, '')}`;
    m = u.match(/(?:x|twitter)\.com\/([^/?#]+)/i);
    if (m && !RESERVED_X.has(m[1].toLowerCase())) return `@${m[1].replace(/^@/, '')}`;
    m = u.match(/threads\.(?:net|com)\/@([^/?#]+)/i);
    if (m) return `@${m[1]}`;
  }
  const meta = (report?.source_meta && typeof report.source_meta === 'object' ? report.source_meta : null) as Record<string, unknown> | null;
  if (meta) {
    const uid = typeof meta.uploader_id === 'string' ? meta.uploader_id.trim() : '';
    if (uid) return uid.startsWith('@') ? uid : `@${uid}`;
    const up = typeof meta.uploader === 'string' ? meta.uploader.trim() : '';
    if (up) return up;
    const ch = typeof meta.channel === 'string' ? meta.channel.trim() : '';
    if (ch) return ch;
  }
  return null;
}

export function listStyles(): SavedStyle[] {
  const root = STYLES_DIR();
  if (!existsSync(root)) return [];
  const out: SavedStyle[] = [];
  for (const id of readdirSync(root)) {
    const m = readJSON<SavedStyle>(join(root, id, 'meta.json'));
    if (m && m.id) out.push(m);
  }
  return out.sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
}

export function getStyle(id: string): SavedStyle | null {
  if (!/^[\w-]+$/.test(id)) return null;
  return readJSON<SavedStyle>(join(styleDir(id), 'meta.json'));
}

export function styleThumbPath(id: string): string | null {
  if (!/^[\w-]+$/.test(id)) return null;
  const p = join(styleDir(id), 'thumb.jpg');
  return existsSync(p) ? p : null;
}

export function saveStyleFromProject(projectId: string, opts: { name?: string; variation?: string } = {}): SavedStyle {
  const d = dirOf(projectId), job = load(projectId);
  const analysisSrc = join(d, 'analysis');
  if (!existsSync(join(analysisSrc, 'STYLE.md')) || !existsSync(join(analysisSrc, 'route.json'))) {
    throw new Error('Project has no completed style analysis yet');
  }
  const route = readJSON<{ engine?: string; style?: string; medium?: string }>(join(analysisSrc, 'route.json')) || {};
  const report = readJSON<Record<string, unknown>>(join(analysisSrc, 'report.json'));
  const id = slug();
  const dst = styleDir(id), dstAnalysis = join(dst, 'analysis');
  mkdirSync(dstAnalysis, { recursive: true });
  for (const f of ANALYSIS_FILES) {
    const src = join(analysisSrc, f);
    if (existsSync(src)) copyFileSync(src, join(dstAnalysis, f));
  }
  const variation = (opts.variation || '').trim();
  if (variation) {
    appendFileSync(join(dstAnalysis, 'STYLE.md'), `\n\n## Style Variation\n${variation}\n`, 'utf8');
  }
  const thumbSrc = [
    join(d, 'out', 'check', 'style_1.jpg'),
    join(analysisSrc, 'sheet_scenes.jpg'),
    join(analysisSrc, 'sheet_1fps.jpg'),
  ].find((p) => existsSync(p));
  if (thumbSrc) copyFileSync(thumbSrc, join(dst, 'thumb.jpg'));

  let engineFrozen = false;
  if (route.engine) {
    const projEng = join(d, 'build', 'engine', route.engine);
    const skillEng = join(ROOT, '.claude', 'skills', route.engine);
    const engSrc = existsSync(projEng) ? projEng : existsSync(skillEng) ? skillEng : null;
    if (engSrc) {
      const engDst = join(dst, 'engine', route.engine);
      mkdirSync(engDst, { recursive: true });
      cpSync(engSrc, engDst, { recursive: true, filter: (f) => !/node_modules|[\\/]\.git([\\/]|$)/.test(f) });
      writeFileSync(join(engDst, 'SNAPSHOT.json'), JSON.stringify({ engine: route.engine, frozenAt: now(), path: relative(ROOT, engDst).replace(/\\/g, '/') }, null, 1));
      engineFrozen = true;
    }
  }

  const handle = job.reference.type === 'url' ? extractSocialHandle(job.reference.src, report) : null;
  const name = (opts.name || '').trim() || handle || route.style || job.title;
  const ts = now();
  const meta: SavedStyle = {
    id,
    name: Array.from(name).slice(0, 60).join(''),
    sourceProjectId: projectId,
    ...(job.reference.type === 'url' ? { sourceUrl: job.reference.src } : {}),
    engine: route.engine,
    ...(engineFrozen ? { engineFrozen: true } : {}),
    style: route.style,
    medium: route.medium,
    createdAt: ts,
    updatedAt: ts,
    thumb: thumbSrc ? `/api/styles/${id}/thumb` : null,
    ...(variation ? { variation } : {}),
  };
  writeMeta(id, meta);
  return meta;
}

export function createStyleVariation(baseStyleId: string, opts: { name?: string; variation: string }): SavedStyle {
  const base = getStyle(baseStyleId);
  if (!base) throw new Error('Base style not found');
  const variation = (opts.variation || '').trim();
  if (!variation) throw new Error('Variation description is required');

  const id = slug();
  const srcDir = styleDir(baseStyleId), dstDir = styleDir(id), dstAnalysis = join(dstDir, 'analysis');
  mkdirSync(dstAnalysis, { recursive: true });
  for (const f of ANALYSIS_FILES) {
    const s = join(srcDir, 'analysis', f);
    if (existsSync(s)) copyFileSync(s, join(dstAnalysis, f));
  }
  appendFileSync(join(dstAnalysis, 'STYLE.md'), `\n\n## Style Variation\n${variation}\n`, 'utf8');
  const thumbSrc = join(srcDir, 'thumb.jpg');
  const hasThumb = existsSync(thumbSrc);
  if (hasThumb) copyFileSync(thumbSrc, join(dstDir, 'thumb.jpg'));
  const engSrcDir = join(srcDir, 'engine');
  if (existsSync(engSrcDir)) {
    cpSync(engSrcDir, join(dstDir, 'engine'), { recursive: true });
  }

  const ts = now();
  const name = (opts.name || '').trim() || `${base.name} (variación)`;
  const meta: SavedStyle = {
    ...base,
    id,
    name: Array.from(name).slice(0, 60).join(''),
    parentStyleId: baseStyleId,
    variation,
    createdAt: ts,
    updatedAt: ts,
    thumb: hasThumb ? `/api/styles/${id}/thumb` : null,
  };
  writeMeta(id, meta);
  return meta;
}

export function applyStyleToProject(styleId: string, projectId: string, opts: { autoVary?: boolean; variation?: string } = {}): SavedStyle {
  const meta = getStyle(styleId);
  if (!meta) throw new Error('Saved style not found');
  const srcAnalysis = join(styleDir(styleId), 'analysis'), dstAnalysis = join(dirOf(projectId), 'analysis');
  mkdirSync(dstAnalysis, { recursive: true });
  for (const f of ANALYSIS_FILES) {
    const s = join(srcAnalysis, f);
    if (existsSync(s)) copyFileSync(s, join(dstAnalysis, f));
  }
  if (meta.engine) {
    const engSrc = join(styleDir(styleId), 'engine', meta.engine);
    if (existsSync(engSrc)) {
      const engDst = join(dirOf(projectId), 'build', 'engine', meta.engine);
      mkdirSync(engDst, { recursive: true });
      cpSync(engSrc, engDst, { recursive: true });
      writeFileSync(join(engDst, 'SNAPSHOT.json'), JSON.stringify({ engine: meta.engine, frozenAt: now(), path: relative(ROOT, engDst).replace(/\\/g, '/') }, null, 1));
    }
  }
  const variation = (opts.variation || '').trim();
  if (variation) {
    appendFileSync(join(dstAnalysis, 'STYLE.md'), `\n\n## Style Variation\n${variation}\n`, 'utf8');
  }
  if (opts.autoVary) {
    appendFileSync(
      join(dstAnalysis, 'STYLE.md'),
      `\n\n## Autonomous Creative Variation\nKeep the reference's pacing, shot rhythm, and structural arc, but autonomously introduce fresh creative variations in:\n- Color palette & lighting mood\n- Typography & caption styling\n- Camera moves & secondary motion details\n- Drawing details, character styling, and props\n`,
      'utf8',
    );
  }
  return meta;
}

export function deleteStyle(id: string): boolean {
  if (!/^[\w-]+$/.test(id)) return false;
  const d = styleDir(id);
  if (!existsSync(d)) return false;
  rmSync(d, { recursive: true, force: true });
  return true;
}
