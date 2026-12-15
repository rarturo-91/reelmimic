#!/usr/bin/env python3
"""local_assets.py — fetch all plan.json `to_fetch` assets locally without spawning an LLM turn.

    python local_assets.py <project_dir>

Writes <project_dir>/assets/fetched.json and <project_dir>/assets/ASSETS.md.
Exits 0 if all `to_fetch` assets were fetched (or there were none); exits 1 if any failed so the caller can fall back.
"""
import argparse, json, os, sys, types, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fetch_assets


def ext_from_url(url: str, kind: str) -> str:
    path = urllib.parse.urlparse(url).path
    ext = os.path.splitext(path)[1].lower()
    if ext in (".png", ".jpg", ".jpeg", ".webp", ".svg", ".mp3", ".wav", ".ogg", ".m4a"):
        return ext
    return ".jpg" if kind == "image" else ".mp3"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("project")
    args = ap.parse_args()
    proj = args.project
    plan_path = os.path.join(proj, "plan.json")
    adir = os.path.join(proj, "assets")
    os.makedirs(adir, exist_ok=True)

    with open(plan_path, encoding="utf-8") as f:
        plan = json.load(f)
    todo = [a for a in (plan.get("assets") or []) if isinstance(a, dict) and a.get("status") == "to_fetch"]
    if not todo:
        with open(os.path.join(adir, "fetched.json"), "w", encoding="utf-8") as f:
            json.dump([], f, indent=1)
        return

    results = []
    any_failed = False
    for idx, item in enumerate(todo):
        aid = str(item.get("id") or f"A{idx + 1}")
        kind = "audio" if str(item.get("kind", "")).lower() in ("audio", "music", "sfx", "sound") else "image"
        query = str(item.get("query") or item.get("purpose") or aid).strip()
        try:
            hits = fetch_assets.openverse(kind, query, 5, False)
            if not hits:
                hits = fetch_assets.pixabay(query, 5) if kind == "image" else fetch_assets.freesound(query, 5)
            chosen = next((h for h in hits if h.get("url")), None)
            if not chosen:
                any_failed = True
                results.append({"id": aid, "status": "failed", "note": f"no license-safe results for '{query}'"})
                continue
            name = f"{aid}{ext_from_url(chosen['url'], kind)}"
            ns = types.SimpleNamespace(
                project=proj,
                url=chosen["url"],
                name=name,
                source=chosen.get("source") or "openverse",
                page=chosen.get("page") or chosen["url"],
                license=chosen.get("license") or "unknown",
                attribution=chosen.get("attribution") or "",
            )
            fetch_assets.get(ns)
            results.append({
                "id": aid,
                "file": f"assets/{name}",
                "source": ns.source,
                "url": ns.url,
                "license": ns.license,
                "attribution": ns.attribution,
                "status": "fetched",
                "note": "fetched locally",
            })
        except Exception as e:
            any_failed = True
            results.append({"id": aid, "status": "failed", "note": str(e)})

    with open(os.path.join(adir, "fetched.json"), "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, indent=1)
    if any_failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
