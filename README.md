> [!NOTE]
> **⭐ Star and fork counts were reset to zero on October 20, 2026** because the repository was accidentally made private for a short time. The project is still actively maintained. Details in [#115](https://github.com/edenfunf/reelmimic/issues/115).

<div align="center">

<img src="docs/assets/logo.svg" width="76" alt="ReelMimic">

# ReelMimic

**Show it a video you love. Get a new video in the same style.**

Open-source AI video style cloning for 2D animation and motion graphics, powered by Antigravity, Claude Code, or Codex agents.

[![License: MIT](https://img.shields.io/badge/license-MIT-7A6BFF)](LICENSE)
[![Antigravity](https://img.shields.io/badge/Antigravity-supported-4285F4)](https://antigravity.google)
[![Claude Code](https://img.shields.io/badge/Claude_Code-supported-E86BD2)](https://docs.anthropic.com/en/docs/claude-code)
[![Codex CLI](https://img.shields.io/badge/Codex_CLI-supported-FF9D5C)](https://github.com/openai/codex)
![Node 22.18+](https://img.shields.io/badge/node-22.18%2B-5B57F0)
![Python 3.10+](https://img.shields.io/badge/python-3.10%2B-5B57F0)

> [!IMPORTANT]
> **About this fork:** This is a fork of [edenfunf/reelmimic](https://github.com/edenfunf/reelmimic) created to run ReelMimic natively with **Google Antigravity** (`agy` CLI + `.agents/hooks.json` lifecycle harness) and to add additional features and options on top of upstream.

**English** · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md)

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/assets/demo-sugar.gif" alt="Sugar Rush"></td>
    <td align="center" width="33%"><img src="docs/assets/demo-sunshine-boy.gif" alt="Sunshine Boy"></td>
    <td align="center" width="33%"><img src="docs/assets/demo-cat-bath.gif" alt="Bath Time"></td>
  </tr>
  <tr>
    <td align="center"><b>Sugar Rush</b><br><sub>music video · hand-painted · 58 s</sub></td>
    <td align="center"><b>Sunshine Boy</b><br><sub>music video · hand-painted · 63 s</sub></td>
    <td align="center"><b>Bath Time</b><br><sub>narrated comic · 30 s</sub></td>
  </tr>
</table>

<sub>Each one made with ReelMimic from a reference video and a one-line brief. Previews are silent, with the lyrics cropped out.</sub>

</div>

## What is this?

Ever watched a video and thought "I want one in that style, but completely my own"?

Just drop it into ReelMimic. A file, a phone recording or a YouTube link all work. Then tell it what you want to make.

First it takes the reference apart: editing rhythm, shot lengths, transitions, framing, colors and camera moves. Then
it puts together a plan for you to check. You can chat right next to it, change settings or add assets, and start
when you're happy.

Once production starts, the work is split across several AI agents. Different parts of the video are made at the same
time, and every shot is handed to a different agent to check. If something's wrong it goes back to be fixed, so it's
not a one-shot generate-and-done.

ReelMimic learns how the reference was made. It doesn't carry over the original footage, characters or assets.

The whole thing runs on your own computer, with your own Claude Code or Codex.

<p align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/home-en-dark.png">
  <img src="docs/assets/home-en-light.png" alt="ReelMimic home page" width="860">
</picture>
</p>

<p align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/flow-en-dark.png">
  <img src="docs/assets/flow-en-light.png" alt="How ReelMimic works" width="860">
</picture>
</p>

## What it does

- **Breaks down the reference.** Shot count, shot lengths, BPM, transitions, colors, framing and camera moves.
- **Shows you the plan first.** Storyboard, characters, assets and a few style frames. Chat about it until you like it, then approve.
- **Several AI agents share the work.** Up to 6 work on different parts of the video. Each finished shot goes to a new agent for review, so nobody grades their own work.
- **Fixes need proof.** Every fix comes with before and after screenshots, and the reviewer checks them.
- **You can see what it's doing.** What each agent is thinking, what it ran, which frames it looked at. The full log is there too.
- **Comment right on the video.** When it's done, scrub to any second and type a note. Send them all at once.
- **New styles are just Markdown.** One file per style, no code.
- **Four languages.** Español, English, 繁體中文 and 简体中文, switch in the top right.

## Additional features in this fork

Compared to upstream `edenfunf/reelmimic`, this fork adds:

- **Native Google Antigravity support (`agy` CLI + lifecycle harness):** Run ReelMimic directly with Antigravity (`--input-format stream-json --output-format stream-json`) alongside Claude Code and Codex, with full UI parity (status indicator, agent picker, tool labels, frame thumbnails) and native `.agents/hooks.json` guardrails (`PreToolUse`, `PostToolUse`, `PreInvocation`, `Stop`).
- **Saved styles library with visual thumbnails & linked production skill (skip analysis):** Save any analyzed or finished project's style (with a preview thumbnail and a frozen snapshot of its production engine skill) and reuse it directly on new videos to skip `analyzing`, `styling`, and re-discovering the engine.
- **Automatic `@username` naming from social links:** Styles created from TikTok, Instagram, YouTube, X/Twitter, or Threads links are automatically saved under the creator's `@username` (extracted from the URL or `yt-dlp` metadata).
- **Style variations (saved as modified styles):** Type how you want to modify a saved style (e.g., palette, typography, mood) and save it as a new modified style in your library.
- **Autonomous creative variation toggle:** A checkbox under saved styles lets the project preserve the saved style's pacing and structure while autonomously varying colors, typography, camera/motion details, and drawing aesthetics.
- **Spanish interface (`Español`):** Full Spanish translation in the web UI (including detected style descriptions), server messages, and AI director prompts.
- **Local voiceover & voice cloning (`Qwen3-TTS-12Hz-1.7B-Base` & `CustomVoice`):** Before starting a project, choose between **voice cloning** from a short audio sample (`Qwen/Qwen3-TTS-12Hz-1.7B-Base`) or **local neural voiceover** in **English and Spanish** (`Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice` with 9 preset speakers and optional tone/style instructions). If the selected model is not cached locally yet, ReelMimic notifies you and downloads it automatically before starting the workflow.
- **Ranked production skill options with similarity %:** The style stage evaluates multiple compatible 2D production skills (`candidates` in `analysis/route.json`), recommends the option with the highest similarity percentage to the reference, and lets you switch skills interactively before production.
- **Delete projects (including in-progress) with full cleanup:** Delete any project from the home cards or project header to immediately cancel active agent/render processes and remove all generated files under `projects/<id>/`.
- **Local-first pipeline optimizations (less CLI/LLM usage):** Deterministic steps (`motion_score.py from-ref` + `compile`, `look.mts` contact sheets/scans, and `compare.py` `style_distance.json`) run locally on the server before invoking agents, cutting unnecessary CLI turns and token usage.
- **Three.js 2D engine (`three-2d`):** Hardware-accelerated orthographic WebGL 2D engine (`.claude/skills/three-2d/` + `three-2d-motion` style) wired directly to Motion Score (`Score.cam`) and `render.mjs`, validated with `compare.py` (75.3% overall similarity, 95.5% structure, 84.7% camera, 100% peaks at ~57 ms/frame).

### How this changes the pipeline

<p align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/pipeline-diff-dark.png">
  <img src="docs/assets/pipeline-diff-light.png" alt="ReelMimic Pipeline: Upstream vs. Local-First Fork" width="860">
</picture>
</p>

| Stage | Upstream | This fork (Local-First) | Impact |
|---|---|---|---|
| **Style & Engine Discovery** | Runs `analyzing` and AI `styling` on every video | **Saved Styles + linked skill snapshot** skips `analyzing` and `styling` when reusing a style; new analyses score multiple production skills (`candidates`) and recommend the highest similarity % | Saves 100% of analysis + style turns on reuse; transparent engine choice |
| **Voice Preparation** | External TTS keys or manual audio | Optional local **`Qwen3-TTS-12Hz-1.7B-CustomVoice` (EN/ES neural speakers)** or **`Qwen3-TTS-12Hz-1.7B-Base` (voice cloning)** before starting (auto-downloads & notifies if missing) | Zero-API local voiceover & cloning |
| **Pre-Production Assets** | Dedicated `pre_assets` AI agent turn | Server runs `local_assets.py` for `to_fetch` assets first; falls back to `pre_assets` only if any item fails | `-1` AI turn when all assets resolve locally |
| **Production Setup** | Director AI runs `motion_score.py` inside setup | Server pre-runs `motion_score.py from-ref` + `compile` locally before setup (`runLocalMotionScore`) | Fewer LLM tool calls & tokens |
| **Cast & Shot QA** | Cast lineup AI turn + 1 fresh QA agent per shot | **Fast mode:** skips cast lineup when all characters pass (`fast`) and batches shot QA per segment | Major turn reduction on multi-shot segments |
| **Assembly & Post-Render Scan** | Director AI renders/encodes `out/video.mp4` | Server runs `runLocalAssemble` + `look.mts` locally (`-1` Director turn) | `-1` full Director turn |
| **Final Critic Prep & QA Gate** | Critic AI runs `compare.py`, prep scripts, and hunts black/freeze defects | Server pre-computes `compare.py` + `local_critic_prep.py`; `local-qa.ts` (`motion_check.py`) routes deterministic black/freeze/hard-cut defects straight to Revise | Critic AI reserved for creative judgment |
| **2D Rendering** | Canvas/DOM, watercolor, and stop-motion engines | Adds `three-2d` orthographic WebGL engine wired to `Score.cam` | ~57 ms/frame hardware-accelerated 2D |

> [!NOTE]
> `LOCAL_FIRST` is enabled by default in `app/server/store.ts`. Every local offload is non-fatal and safely falls back to the corresponding AI agent turn if a local tool or output is unavailable. Benchmarked before merging into `main`: **-33% model calls with 100% `compare.py` visual parity**.

## Good to know

- **2D only, eight drawing engines:** vector / motion graphics (built on
  [HyperFrames](https://github.com/heygen-com/hyperframes)), hand-painted watercolor (built on
  [painted-animation](https://github.com/tuzhechen2005/painted-animation)), Three.js 2D orthographic WebGL
  (`three-2d`), crayon picture book, pixel art, paper
  cut-out stop-motion, whiteboard doodle, and anime cel. The newer engines are young and have had less real-world use than
  the first two. When a reference doesn't match a known style, it uses the closest engine and writes up a proposal
  for a new style.
- **It takes a while.** A 30–60 second video usually takes 1–3.5 hours after you approve the plan, depending on the
  length and the look. Watercolor and crayon are the slowest, because every frame is painted with brushes.
- **It uses your AI plan.** All the work runs through your Antigravity, Claude Code, or Codex account, so it counts toward that
  account's usage. If you hit a limit, the job pauses and can pick up where it stopped.
- **Tested mostly on Windows.** macOS and Linux should work, but they've had less testing. Issues are welcome.
- **No real people.** It makes animation, not live-action footage of real people.

## FAQ

### Can AI make a new video in the style of a reference video?

Yes, that's what ReelMimic is for. Give it a reference (a file, a phone recording or a YouTube link) and a one-line
brief, and it makes a new 2D animation that follows the reference's editing style.

### Can it copy the pacing, cuts and transitions of a YouTube video?

Yes. It measures shot count, shot lengths, BPM and beat points, transitions, framing, colors and camera moves, and the
plan is built on those numbers.

### Is this video-to-video style transfer?

No. Style transfer repaints every frame of an existing video. ReelMimic studies how the reference was made, then
builds a new video from scratch, shot by shot, with its own characters and story.

### Can it make an animated music video?

Yes. Sugar Rush and Sunshine Boy above are both music videos made from a reference and a song. Lyrics only come from
text you give it.

### Can it edit my own live-action footage, or make realistic video?

No. It only makes 2D animation: vector / motion graphics, watercolor, crayon, pixel art, paper cut-out, whiteboard
and anime cel.

### Is it free and open source?

The code is MIT and runs on your own computer. The AI work counts toward your own Claude Code or Codex usage. Extra
API keys (voices, stock media) are optional.

### Will it copy the original video's footage or characters?

No. It learns the technique only. Footage, characters, logos and assets from the reference are never reused.

## Roadmap

- More built-in characters and styles for each engine
- Save a newly discovered style from the web app, so the next similar reference matches it directly
- Faster watercolor rendering

## Getting started

You'll need Node.js 22.18+, Python 3.10+, FFmpeg, Chrome, and at least one of **Antigravity CLI (`agy`)**, [Claude Code](https://docs.anthropic.com/en/docs/claude-code), or [Codex CLI](https://github.com/openai/codex) (logged in).

```bash
git clone https://github.com/rarturo-91/reelmimic.git && cd reelmimic
./install.sh      # on Windows, double-click install.bat
./start.sh        # on Windows, double-click start.bat
```

Then open <http://localhost:4318>. The install script checks your setup and tells you if anything's missing. You can run
the check again any time with `cd app && npm run doctor`. Antigravity picks up `AGENTS.md` and `.agents/hooks.json`
automatically, Claude Code picks up `.claude/skills/` and `.claude/settings.json`, and Codex reads `AGENTS.md`.

### Your first video

1. On the home page, drop in a reference video or paste a link, say what you want, and pick Claude Code or Codex.
2. Wait for the breakdown and the plan. If you want changes, say so in the chat on the right. Screenshots work too.
3. If the plan asks you for something (lyrics, say), add it or skip it, then hit **Approve and start**.
4. The **Production line** tab shows where each character and each part of the video is, with the review screenshots.
5. When it's done, leave a note at whatever second looks off.

## Settings

API keys and a few paths go in `~/.reelmimic/secrets.json`. That file lives outside the repo, so it never gets
committed. See [`secrets.example.json`](secrets.example.json) for the format.

| Key | What it's for |
|---|---|
| `YATING_KEY` | Yating's Taiwanese Mandarin voices, for narration |
| `ELEVENLABS_API_KEY` | Optional ElevenLabs TTS for workflows using the shared audio engine; also install `elevenlabs` in ReelMimic's configured Python environment |
| `PIXABAY_KEY`, `FREESOUND_KEY` | More images, music and sound effects you're allowed to use (optional, Openverse works without a key) |
| `FFMPEG_DIR`, `CHROME_PATH`, `CODEX_BIN`, `AGY_BIN`, `PYTHON` | Where to find these tools if they're not on your PATH |
| `AGY_MODEL`, `AGY_EFFORT` | Optional model and reasoning effort (`low\|medium\|high\|xhigh\|max`) overrides for Antigravity CLI |
| `CODEX_SANDBOX` | Codex sandbox mode (default `danger-full-access`, like Claude Code with Bash allowed; `workspace-write` blocks the Chrome renderer) |
| `BUILDERS`, `MAX_AGENTS` | How many agents work on one video at once (default 6), and the limit across all projects (default 12) |
| `PORT` | Web port (default 4318) |
| `AGENTS_TTL_MS` | How long the detected Claude Code / Codex list is reused (default 300000 = 5 min; a missing agent is re-checked every 30 s; `0` re-checks on every request). Click the agent pill in the header to re-check now. A CLI installed into a new PATH folder still needs a server restart |
| `REELMIMIC_SECRETS` | Path to a different secrets file (legacy: `CLONE_STUDIO_SECRETS`) |
| `UPLOAD_POST_KEY`, `UPLOAD_POST_USER` | Optional. Post a finished video to TikTok, Instagram, YouTube and others with `npm run post-video` (see below); `UPLOAD_POST_API` overrides the API address |

### Posting the finished video (optional)

ReelMimic never posts anything by itself. Once a project's final review is done and you're happy with the video, you can
send it to your social accounts through [Upload-Post](https://upload-post.com) from the `app/` folder:

```bash
npm run post-video -- <project id> --platforms tiktok,instagram,youtube              # dry run: shows what it would post
npm run post-video -- <project id> --platforms tiktok --at 2026-10-05T18:00 --tz Europe/Madrid --send
```

Without `--send` nothing leaves your computer. It only takes projects whose final review passed (`--force` to post one
that stopped with must-fix items left), uses the plan's title
unless you pass `--title`, and a rerun of the same video won't post it twice.

## Docs

- [Architecture](docs/ARCHITECTURE.md): how the whole thing runs, where files go, how the AI plugs in
- [Extending](docs/EXTENDING.md): adding styles, rendering engines, or another AI
- [Contributing](CONTRIBUTING.md)
- [Troubleshooting](TROUBLESHOOTING.md): the setup problems the doctor detects, and their fixes

## Ground rules

- It learns technique from the reference (pacing, framing, transitions, how the jokes land). It never reuses the
  footage, characters, logos or assets.
- Characters are original unless you bring your own designs, in which case it follows yours.
- Anything it finds online gets logged with its source, author and license. Unclear licenses are flagged.
- Lyrics only come from text you give it. It won't download commercial songs.
- What you do with the videos is up to you, so make sure you have the rights.

## License

The code is [MIT](LICENSE). Third-party skills and assets bundled here keep their own licenses, listed in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
