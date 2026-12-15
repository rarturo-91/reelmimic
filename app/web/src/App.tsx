import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_QUALITY, QWEN_CUSTOM_SPEAKERS } from '../../shared/types.ts';
import type { AgentKind, AgentStatus, Config, ProjectSummary, QwenTtsStatus, QwenTtsVariant, Quality, SavedStyle } from '../../shared/types.ts';
import { api } from './api.ts';
import { I, BrandMark, Orb, Seg, AutoText, ago, RoundsEditor, QualityPicker, QUALITY_INFO, estimate } from './ui.tsx';
import type { IconName, RoundValues } from './ui.tsx';
import { Project, Status } from './Project.tsx';
import { LANGS, lang as initialLang, setLang } from './i18n.ts';

// ---------- router & theme ----------
const useRoute = (): { page: 'project'; id: string } | { page: 'home'; id?: undefined } => {
  const [h, setH] = useState(location.hash);
  useEffect(() => { const f = () => { setH(location.hash); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const m = h.match(/^#\/p\/([\w-]+)/);
  return m ? { page: 'project', id: m[1] } : { page: 'home' };
};
const store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch {} } };
function useTheme(): [string, () => void] {
  const sys = () => (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const [t, setT] = useState(() => store.get('theme') || sys());
  useEffect(() => { document.documentElement.dataset.theme = t; }, [t]);
  return [t, () => { const n = t === 'dark' ? 'light' : 'dark'; store.set('theme', n); setT(n); }];
}

const agentName = (a: AgentKind) => (a === 'antigravity' ? 'Antigravity' : a === 'codex' ? 'Codex' : 'Claude Code');

export default function App() {
  const r = useRoute(), [theme, toggle] = useTheme();
  const [agents, setAgents] = useState<Partial<AgentStatus> | undefined>(undefined);
  const loadAgents = (refresh = false) => { setAgents(undefined); api.agents(refresh).then(setAgents).catch(() => setAgents({})); };
  useEffect(() => loadAgents(), []);
  return (
    <>
      <header className="nav">
        <a className="brand" href="#/"><BrandMark />ReelMimic</a>
        <span className="sp" />
        <button className="agents-cap" title="已連線的 AI 導演（點一下重新偵測）" disabled={agents === undefined} onClick={() => loadAgents(true)}>
          <span><i className={`dot ${agents === undefined ? '' : agents?.antigravity ? 'on' : 'bad'}`} /><span className="lbl">Antigravity</span></span>
          <span><i className={`dot ${agents === undefined ? '' : agents?.claude ? 'on' : 'bad'}`} /><span className="lbl">Claude Code</span></span>
          <span><i className={`dot ${agents === undefined ? '' : agents?.codex ? 'on' : 'bad'}`} /><span className="lbl">Codex</span></span>
        </button>
        <LangMenu />
        <button className="icon-btn" onClick={toggle} aria-label="切換外觀"><I n={theme === 'dark' ? 'sun' : 'moon'} /></button>
      </header>
      {r.page === 'home' ? <Home agents={agents} /> : <Project key={r.id} id={r.id} />}
    </>
  );
}

// ---------- language menu (top right) ----------
function LangMenu() {
  const [cur, setCur] = useState(initialLang), [open, setOpen] = useState(false), ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const f = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false); addEventListener('mousedown', f); return () => removeEventListener('mousedown', f); }, []);
  const L = LANGS.find((l) => l.id === cur)!;
  return (
    <div className="lang" ref={ref} data-no-i18n>
      <button className="lang-btn" onClick={() => setOpen(!open)} aria-haspopup="listbox" aria-expanded={open} title="Language / 介面語言"><I n="globe" /><span>{L.short}</span></button>
      {open && <div className="lang-menu" role="listbox">{LANGS.map((l) => (
        <button key={l.id} role="option" aria-selected={l.id === cur} className={l.id === cur ? 'on' : ''} onClick={() => { setLang(l.id); setCur(l.id); setOpen(false); }}>
          <span>{l.label}</span>{l.id === cur && <I n="check" s={2.4} />}</button>))}</div>}
    </div>
  );
}

// ---------- home ----------
const SUGGEST = ['做一支類似風格的 30 秒影片，主軸是愛情，要有好笑的反轉', '同樣的剪法，改成介紹我們的新 App', '保留節奏和轉場，主題換成親情，直式 9:16', '把我的小故事畫成 Q 版漫畫，第一人稱旁白'];
const HOW: [IconName, string, string][] = [['scan', '拆解風格', '剪法、節奏、轉場、畫面語言逐鏡量測'], ['wand', '選製作技能', '判斷畫風，交給對應的製作 skill'], ['film', '前製企劃', '分鏡、運鏡、素材、定調畫面，和你來回對焦'], ['check', '關卡審查', '角色、每一段都即時檢查，過關才往下做']];

function Home({ agents }: { agents?: Partial<AgentStatus> }) {
  const [list, setList] = useState<ProjectSummary[] | null>(null);
  useEffect(() => { api.projects().then((l) => setList(l.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')))).catch(() => setList([])); }, []);
  const removeProject = async (e: React.MouseEvent, p: ProjectSummary) => {
    e.preventDefault(); e.stopPropagation();
    if (!confirm(`確定要刪除「${p.title}」與其所有已產生的檔案嗎？`)) return;
    try { await api.deleteProject(p.id); setList((prev) => (prev || []).filter((x) => x.id !== p.id)); } catch {}
  };
  return (
    <main className="home">
      <section className="hero fade-in">
        <Orb size={64} />
        <h1>丟一支喜歡的影片，<br /><span className="grad">做出同樣風格的新作品。</span></h1>
        <p>AI 導演拆解它的剪法與畫面語言，和你一起把腳本、運鏡、素材想清楚，核准後才開始生成，每一段都檢查過才交件。</p>
      </section>
      <Composer agents={agents} />
      <div className="how">{HOW.map(([ico, t, d]) => <div key={t}><i><I n={ico} /></i><b>{t}</b><span>{d}</span></div>)}</div>
      {list && list.length > 0 && <section>
        <div className="section-title"><h2>專案</h2><span className="small faint">{list.length}</span></div>
        <div className="plist">{list.map((p, i) => (
          <a key={p.id} className="pcard fade-in" onMouseEnter={(e) => { const v = e.currentTarget.querySelector('video'); if (v) { v.currentTime = 3; v.play().catch(() => {}); } }} onMouseLeave={(e) => e.currentTarget.querySelector('video')?.pause()} style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }} href={`#/p/${p.id}`}>
            <div className="th" style={{ backgroundImage: p.thumb ? `url("${api.file(p.id, p.thumb)}")` : undefined }}>
              {p.stage === 'done' && <video muted loop playsInline preload="none" src={api.file(p.id, 'out/video.mp4')} onError={(e) => e.currentTarget.remove()} />}
              <Status stage={p.stage} />
              <button type="button" className="pcard-del" title="刪除專案" aria-label="刪除專案" onClick={(e) => removeProject(e, p)}><I n="x" s={2.2} /></button>
            </div>
            <div className="meta"><b>{p.title}</b><div className="small faint" style={{ marginTop: 2 }}>{agentName(p.agent)} · {ago(p.updatedAt)}{p.needs ? ` · ${p.needs} 項待你提供` : ''}</div></div>
          </a>))}</div>
      </section>}
    </main>
  );
}

const ytId = (u: string) => (u.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/) || [])[1];
function Composer({ agents }: { agents?: Partial<AgentStatus> }) {
  const [file, setFile] = useState<File | null>(null), [url, setUrl] = useState(''), [linkMode, setLinkMode] = useState(false);
  const [brief, setBrief] = useState(''), [agent, setAgent] = useState<AgentKind>('antigravity'), [inputs, setInputs] = useState<File[]>([]);
  const [drag, setDrag] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const [rounds, setRounds] = useState<RoundValues>({}), [roundsOpen, setRoundsOpen] = useState(false), [config, setConfig] = useState<Config | null>(null);
  const [quality, setQuality] = useState<Quality>(DEFAULT_QUALITY), [qualityOpen, setQualityOpen] = useState(false);
  const [styles, setStyles] = useState<SavedStyle[]>([]), [styleId, setStyleId] = useState<string>('');
  const [styleVariation, setStyleVariation] = useState(''), [varyName, setVaryName] = useState(''), [autoVary, setAutoVary] = useState(false), [savingVary, setSavingVary] = useState(false), [varySavedMsg, setVarySavedMsg] = useState('');
  const [voiceMode, setVoiceMode] = useState<'none' | 'neural' | 'clone'>('none');
  const [voiceSpeaker, setVoiceSpeaker] = useState<string>('Aiden'), [voiceLang, setVoiceLang] = useState<'English' | 'Spanish'>('Spanish'), [voiceInstruct, setVoiceInstruct] = useState('');
  const [voiceFile, setVoiceFile] = useState<File | null>(null), [voiceRefText, setVoiceRefText] = useState(''), [qwenStatus, setQwenStatus] = useState<QwenTtsStatus | null>(null);
  const voicePick = useRef<HTMLInputElement>(null);
  useEffect(() => { api.config().then(setConfig).catch(() => {}); api.styles().then(setStyles).catch(() => {}); }, []);
  useEffect(() => {
    if (voiceMode === 'none') { setQwenStatus(null); return; }
    const variant: QwenTtsVariant = voiceMode === 'neural' ? 'custom' : 'base';
    let alive = true;
    const poll = () => api.qwenTtsStatus(variant).then((st) => { if (alive) setQwenStatus(st); }).catch(() => {});
    poll();
    const id = setInterval(() => { if (qwenStatus?.state === 'downloading') poll(); }, 2500);
    return () => { alive = false; clearInterval(id); };
  }, [voiceMode, qwenStatus?.state]);
  const preset = config?.presets?.[quality], defaults = preset ? { castRounds: preset.castRounds, chunkRounds: preset.chunkRounds, finalRounds: preset.finalRounds } : null;
  const customRounds = Object.entries(rounds).filter(([, v]) => v != null);
  const pick = useRef<HTMLInputElement>(null), assets = useRef<HTMLInputElement>(null);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => {
    if (!agents || agents[agent]) return;
    const first = (['antigravity', 'claude', 'codex'] as AgentKind[]).find((k) => agents[k]);
    if (first) setAgent(first);
  }, [agents, agent]);
  const validUrl = /^https?:\/\//.test(url.trim());
  const selectedStyle = styles.find((x) => x.id === styleId) || null;
  const ok = (file || validUrl || !!selectedStyle) && brief.trim() && (voiceMode !== 'clone' || !!voiceFile) && !busy;
  const setVideo = (f: File | null | undefined) => { if (f && f.type.startsWith('video/')) { setFile(f); setUrl(''); setLinkMode(false); setErr(''); } else if (f) setErr('請選擇影片檔（mp4 / mov / webm）'); };
  const saveModifiedStyle = async () => {
    if (!selectedStyle || !styleVariation.trim() || savingVary) return;
    setSavingVary(true); setErr(''); setVarySavedMsg('');
    try {
      const created = await api.varyStyle(selectedStyle.id, { name: varyName.trim() || undefined, variation: styleVariation.trim() });
      setStyles((prev) => [created, ...prev]);
      setStyleId(created.id);
      setStyleVariation(''); setVaryName('');
      setVarySavedMsg(created.name);
    } catch (e) { setErr((e as Error).message); }
    setSavingVary(false);
  };
  const submit = async () => {
    if (!ok) return; setBusy(true); setErr('');
    const f = new FormData();
    if (file) f.append('reference', file); else if (validUrl) f.append('url', url.trim());
    if (selectedStyle) f.append('styleId', selectedStyle.id);
    if (selectedStyle && autoVary) f.append('autoVary', '1');
    if (selectedStyle && styleVariation.trim()) f.append('styleVariation', styleVariation.trim());
    if (voiceMode === 'clone' && voiceFile) { f.append('voiceMode', 'clone'); f.append('voiceClone', '1'); f.append('voiceSample', voiceFile); if (voiceRefText.trim()) f.append('voiceRefText', voiceRefText.trim()); }
    if (voiceMode === 'neural') { f.append('voiceMode', 'neural'); f.append('voiceSpeaker', voiceSpeaker); f.append('voiceLang', voiceLang); if (voiceInstruct.trim()) f.append('voiceInstruct', voiceInstruct.trim()); }
    f.append('brief', brief); f.append('agent', agent); f.append('quality', quality); f.append('lang', document.documentElement.lang || 'zh-TW');
    inputs.forEach((x) => f.append('inputs', x));
    customRounds.forEach(([k, v]) => f.append(k, String(v)));
    try { const { id } = await api.create(f); location.hash = `#/p/${id}`; } catch (e) { setErr((e as Error).message); setBusy(false); }
  };
  const yt = ytId(url);
  return (
    <>
      <div className={`composer fade-in ${drag ? 'drag' : ''}`} style={{ animationDelay: '80ms' }}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrag(false); }}
        onDrop={(e) => { e.preventDefault(); setDrag(false); setVideo(e.dataTransfer.files[0]); }}>
        {file ? (
          <div className="ref-slot">
            <div className="ref-thumb"><video src={`${preview}#t=0.5`} muted preload="metadata" /></div>
            <div className="ref-meta"><span className="eyebrow">參考影片</span><b>{file.name}</b><span className="small faint">{(file.size / 1e6).toFixed(1)} MB</span></div>
          </div>
        ) : linkMode ? (
          <>
            <div className="link-in"><I n="link" /><input autoFocus placeholder="貼上 YouTube 或影片連結" value={url} onChange={(e) => setUrl(e.target.value)} /><button className="icon-btn" style={{ width: 28, height: 28, fontSize: 14 }} onClick={() => { setLinkMode(false); setUrl(''); }} aria-label="取消"><I n="x" /></button></div>
            {validUrl && <div className="ref-slot fade-in"><div className="ref-thumb">{yt ? <img src={`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`} alt="" /> : <I n="globe" />}</div><div className="ref-meta"><span className="eyebrow">參考影片連結</span><b>{yt ? `YouTube · ${yt}` : url}</b><span className="small faint">建立專案時自動下載</span></div></div>}
          </>
        ) : (
          <div className="ref-empty" onClick={() => pick.current!.click()}>
            <div className="big-ico"><I n="film" /></div>
            <div className="grow"><b>拖入參考影片，或點擊選擇</b><span className="small">mp4 / mov / webm，手機螢幕錄影也可以（會自動裁掉介面）</span></div>
            <button className="btn sm" onClick={(e) => { e.stopPropagation(); setLinkMode(true); }}><I n="link" />貼連結</button>
          </div>
        )}
        <input ref={pick} type="file" accept="video/*" hidden onChange={(e) => { setVideo(e.target.files![0]); e.target.value = ''; }} />
        {styles.length > 0 && (
          <div className="styles-box">
            <div className="styles-head">
              <span className="eyebrow">已儲存風格</span>
              {selectedStyle ? <button type="button" className="btn sm plain" onClick={() => { setStyleId(''); setVarySavedMsg(''); }}>不使用儲存風格</button>
                : <span className="small faint">套用此風格後可直接略過參考影片分析</span>}
            </div>
            <div className="style-strip">
              {styles.map((st) => (
                <button key={st.id} type="button" className={`style-card ${styleId === st.id ? 'on' : ''}`} onClick={() => { setStyleId(styleId === st.id ? '' : st.id); setVarySavedMsg(''); }}>
                  <div className="style-thumb">{st.thumb ? <img src={api.styleThumb(st.id)} alt={st.name} /> : <I n="wand" />}</div>
                  <div className="style-meta">
                    <b data-no-i18n>{st.name}</b>
                    <span className="tiny faint" data-no-i18n>{st.engine || st.style || 'style'}{st.engineFrozen ? ' · linked' : ''}{st.variation ? ' · mod' : ''}</span>
                  </div>
                </button>
              ))}
            </div>
            {selectedStyle && (
              <div className="style-vary fade-in">
                <div className="small faint" style={{ marginBottom: 6 }}>風格變化（選填）</div>
                <div className="style-vary-row">
                  <input placeholder="描述你想如何調整這個風格，例如：改成霓虹賽博龐克配色、粗體手寫字幕…" value={styleVariation} onChange={(e) => setStyleVariation(e.target.value)} />
                  <input style={{ maxWidth: 180 }} placeholder="修改風格名稱（可留空）" value={varyName} onChange={(e) => setVaryName(e.target.value)} />
                  <button type="button" className="btn sm" disabled={!styleVariation.trim() || savingVary} onClick={saveModifiedStyle}>
                    <I n="spark" />{savingVary ? '…' : '儲存為修改風格'}
                  </button>
                </div>
                {varySavedMsg && <div className="tiny" style={{ color: 'var(--green)', marginTop: 6 }}>已儲存修改風格：<span data-no-i18n>{varySavedMsg}</span></div>}
              </div>
            )}
            <label className="auto-vary-check" title="勾選後會保留節奏結構，並自動微調配色、字體、運鏡動作與繪畫風格">
              <input type="checkbox" checked={autoVary} onChange={(e) => setAutoVary(e.target.checked)} />
              <span>自主變化（色彩、字體、動作與畫風）</span>
            </label>
          </div>
        )}
        <div className="voice-box">
          <div className="voice-modes" role="radiogroup" aria-label="本地旁白語音">
            <span className="eyebrow">本地旁白（Qwen3-TTS）</span>
            <div className="seg" style={{ flexWrap: 'wrap' }}>
              <button type="button" className={voiceMode === 'none' ? 'on' : ''} onClick={() => setVoiceMode('none')}>不啟用</button>
              <button type="button" className={voiceMode === 'neural' ? 'on' : ''} onClick={() => setVoiceMode('neural')}>神經網路語音（英／西）</button>
              <button type="button" className={voiceMode === 'clone' ? 'on' : ''} onClick={() => setVoiceMode('clone')}>複製我的聲音（Base）</button>
            </div>
          </div>
          {voiceMode === 'neural' && (
            <div className="voice-body fade-in">
              <div className="voice-row">
                <select value={voiceLang} onChange={(e) => setVoiceLang(e.target.value as 'English' | 'Spanish')}>
                  <option value="Spanish">Español (Spanish)</option>
                  <option value="English">English</option>
                </select>
                <select value={voiceSpeaker} onChange={(e) => setVoiceSpeaker(e.target.value)}>
                  {QWEN_CUSTOM_SPEAKERS.map((sp) => <option key={sp} value={sp}>{sp}</option>)}
                </select>
                <input placeholder="語氣指示（選填，例如：溫暖有活力、節奏明快）" value={voiceInstruct} onChange={(e) => setVoiceInstruct(e.target.value)} />
              </div>
              {qwenStatus && (
                <div className={`voice-notice ${qwenStatus.modelDownloaded ? 'ok' : qwenStatus.state === 'downloading' ? 'busy' : 'warn'}`}>
                  {qwenStatus.state === 'downloading' ? (
                    <><span className="spin-ring" style={{ width: 12, height: 12 }} /><span>正在下載 Qwen3-TTS-12Hz-1.7B-CustomVoice 模型…</span></>
                  ) : qwenStatus.modelDownloaded ? (
                    <><I n="check" s={2.4} /><span>Qwen3-TTS-12Hz-1.7B-CustomVoice 模型已就緒</span></>
                  ) : (
                    <>
                      <I n="alert" s={2.2} />
                      <span className="grow">尚未下載 Qwen3-TTS-12Hz-1.7B-CustomVoice 模型：開始流程前將自動下載並通知你</span>
                      <button type="button" className="btn sm" onClick={() => api.downloadQwenTts('custom').then(setQwenStatus).catch(() => {})}>立即下載模型</button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
          {voiceMode === 'clone' && (
            <div className="voice-body fade-in">
              <div className="voice-row">
                <button type="button" className={`btn sm ${voiceFile ? 'on' : ''}`} onClick={() => voicePick.current!.click()}>
                  <I n="clip" />{voiceFile ? voiceFile.name : '上傳參考音檔（3–30 秒清晰人聲）'}
                </button>
                <input ref={voicePick} type="file" accept="audio/*" hidden onChange={(e) => { setVoiceFile(e.target.files?.[0] || null); e.target.value = ''; }} />
                <input placeholder="參考音檔逐字稿（選填，可提升複製準確度）" value={voiceRefText} onChange={(e) => setVoiceRefText(e.target.value)} />
              </div>
              {qwenStatus && (
                <div className={`voice-notice ${qwenStatus.modelDownloaded ? 'ok' : qwenStatus.state === 'downloading' ? 'busy' : 'warn'}`}>
                  {qwenStatus.state === 'downloading' ? (
                    <><span className="spin-ring" style={{ width: 12, height: 12 }} /><span>正在下載 Qwen3-TTS-12Hz-1.7B-Base 模型…</span></>
                  ) : qwenStatus.modelDownloaded ? (
                    <><I n="check" s={2.4} /><span>Qwen3-TTS-12Hz-1.7B-Base 模型已就緒</span></>
                  ) : (
                    <>
                      <I n="alert" s={2.2} />
                      <span className="grow">尚未下載 Qwen3-TTS-12Hz-1.7B-Base 模型：開始流程前將自動下載並通知你</span>
                      <button type="button" className="btn sm" onClick={() => api.downloadQwenTts('base').then(setQwenStatus).catch(() => {})}>立即下載模型</button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
        <AutoText minRows={3} placeholder="你想做什麼樣的影片？主題、長度、角色、想保留參考片的哪些地方…" value={brief} onChange={(e) => setBrief(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }} />
        <div className="comp-bar">
          {file && <button className="tool-chip" onClick={() => pick.current!.click()}><I n="retry" />換影片</button>}
          {file && <button className="tool-chip" onClick={() => setFile(null)}><I n="x" />移除</button>}
          <button className={`tool-chip ${inputs.length ? 'on' : ''}`} onClick={() => assets.current!.click()} title="配樂、歌詞、圖片、Logo、自家角色設計圖">
            <I n="clip" />素材{inputs.length > 0 && <span className="n">{inputs.length}</span>}</button>
          <input ref={assets} type="file" multiple hidden onChange={(e) => { setInputs([...e.target.files!]); e.target.value = ''; }} />
          <button className={`tool-chip ${quality !== DEFAULT_QUALITY ? 'on' : ''}`} onClick={() => { setQualityOpen(!qualityOpen); setRoundsOpen(false); }} aria-expanded={qualityOpen} title="品質越高，檢查越細、時間越長">
            <I n="spark" />{QUALITY_INFO[quality].label}</button>
          {defaults && <button className={`tool-chip ${customRounds.length ? 'on' : ''}`} onClick={() => { setRoundsOpen(!roundsOpen); setQualityOpen(false); }} aria-expanded={roundsOpen} title="每一關最多審查、修改幾輪">
            <I n="sliders" /><span className="lbl-wide">審查輪數</span>{customRounds.length > 0 && <span className="n">{customRounds.length}</span>}</button>}
          <span className="grow" />
          <Seg value={agent} onChange={setAgent} options={[
            { value: 'antigravity', label: <><span className="long">Antigravity</span><span className="short">AGY</span></>, disabled: agents && !agents.antigravity, title: agents?.antigravity || '未偵測到' },
            { value: 'claude', label: <><span className="long">Claude Code</span><span className="short">Claude</span></>, disabled: agents && !agents.claude, title: agents?.claude || '未偵測到' },
            { value: 'codex', label: 'Codex', disabled: agents && !agents.codex, title: agents?.codex || '未偵測到' }]} />
          <button className="send" disabled={!ok} onClick={submit} aria-label="開始">{busy ? <span className="spin-ring" /> : <I n="up" s={2.2} />}</button>
        </div>
        {inputs.length > 0 && <div className="small faint" style={{ padding: '8px 10px 2px' }}>素材：{inputs.map((f) => f.name).join('、')}</div>}
        {qualityOpen && <div className="comp-rounds fade-in"><QualityPicker value={quality} onChange={(q) => { setQuality(q); setQualityOpen(false); }} /><div className="tiny faint" style={{ padding: '6px 2px 0' }}>時間以 30 秒的片、核准企劃後計算；做到一半或做完都可以再換（做完升級會從這支片接著修）。</div></div>}
        {roundsOpen && defaults && <div className="comp-rounds fade-in"><RoundsEditor value={rounds} defaults={defaults} onChange={setRounds} pauses={preset?.pauseAtLimit !== false} /></div>}
      </div>
      {err ? <div className="small" style={{ color: 'var(--red)', textAlign: 'center', marginTop: 12 }}>{err}</div>
        : <div className="small faint" style={{ textAlign: 'center', marginTop: 12 }}><span>{QUALITY_INFO[quality].label}</span> <span>{estimate(quality)}</span> · <span>先拆解與企劃，你核准前不會開始生成</span> · <span>Ctrl+Enter 送出</span></div>}
      <div className="suggest">{SUGGEST.map((x) => <button key={x} onClick={() => setBrief(x)}>{x}</button>)}</div>
    </>
  );
}
