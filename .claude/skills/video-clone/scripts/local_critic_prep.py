#!/usr/bin/env python3
"""local_critic_prep.py — pre-generate overview and peak comparison strips for the final critic locally.

    python local_critic_prep.py <project_dir>
"""
import argparse, json, math, os, shutil, subprocess, sys

FFMPEG_FALLBACK = os.environ.get("FFMPEG_DIR", "")
if not shutil.which("ffmpeg") and FFMPEG_FALLBACK and os.path.isdir(FFMPEG_FALLBACK):
    os.environ["PATH"] += os.pathsep + FFMPEG_FALLBACK


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("project")
    args = ap.parse_args()
    proj = args.project
    video = os.path.join(proj, "out", "video.mp4")
    if not os.path.isfile(video):
        return

    critic_dir = os.path.join(proj, "out", "check", "critic")
    os.makedirs(critic_dir, exist_ok=True)
    overview = os.path.join(critic_dir, "overview_0.5s.jpg")
    v_mtime = os.path.getmtime(video)

    if not os.path.isfile(overview) or os.path.getmtime(overview) < v_mtime:
        pr = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video], capture_output=True, text=True)
        try: dur = float(pr.stdout.strip())
        except Exception: dur = 12.0
        rows = max(1, math.ceil(max(1.0, dur * 2.0) / 6.0))
        subprocess.run([
            "ffmpeg", "-v", "error", "-y", "-i", video,
            "-vf", f"fps=2,scale=320:-2,tile=6x{rows}",
            "-frames:v", "1", "-q:v", "4", overview,
        ], capture_output=True)

    plan_path = os.path.join(proj, "plan.json")
    peaks_path = os.path.join(proj, "analysis", "peaks.json")
    ref_proxy = os.path.join(proj, "analysis", "proxy.mp4")
    ref_src = os.path.join(proj, "analysis", "source.mp4")
    ref = ref_proxy if os.path.isfile(ref_proxy) else ref_src if os.path.isfile(ref_src) else ""
    if not ref or not os.path.isfile(plan_path) or not os.path.isfile(peaks_path):
        return

    try:
        with open(plan_path, encoding="utf-8") as f: plan = json.load(f)
        with open(peaks_path, encoding="utf-8") as f: ref_peaks = json.load(f)
    except Exception:
        return

    clip_strip = os.path.join(os.path.dirname(os.path.abspath(__file__)), "clip_strip.py")
    ref_map = {str(p.get("id")): p for p in ref_peaks if isinstance(p, dict) and p.get("id")}
    for i, pk in enumerate(plan.get("peaks") or []):
        if not isinstance(pk, dict):
            continue
        rp = ref_map.get(str(pk.get("ref_peak") or pk.get("id") or ""))
        if not rp or pk.get("build_from_s") is None or pk.get("hit_s") is None:
            continue
        a = float(pk["build_from_s"])
        b = float(pk["hit_s"]) + float(pk.get("hold_after_s") or 1.0)
        ra = float(rp.get("from", 0))
        rb = float(rp.get("to", ra + 4))
        out_jpg = os.path.join(critic_dir, f"peak_{i + 1}_vs_ref.jpg")
        if not os.path.isfile(out_jpg) or os.path.getmtime(out_jpg) < v_mtime:
            subprocess.run([
                sys.executable, clip_strip, video,
                "--range", f"{a:.2f}:{b:.2f}",
                "--vs", ref, "--vs-range", f"{ra:.2f}:{rb:.2f}",
                "--out", out_jpg,
            ], capture_output=True)


if __name__ == "__main__":
    main()
