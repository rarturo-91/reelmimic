#!/usr/bin/env python3
"""Local voice cloning (Base) & neural preset voiceover (CustomVoice) with Qwen3-TTS.

Usage:
  python qwen_tts_clone.py --status [--model base|custom]
  python qwen_tts_clone.py --download [--model base|custom]
  python qwen_tts_clone.py --ref-audio sample.wav [--ref-text "..."] --text "..." [--lang Spanish] --out out.wav
  python qwen_tts_clone.py --model custom --speaker Aiden [--instruct "..."] --text "..." [--lang Spanish] --out out.wav
"""
import argparse
import importlib.util
import json
import os
import sys

MODEL_MAP = {
    "base": "Qwen/Qwen3-TTS-12Hz-1.7B-Base",
    "custom": "Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice",
}


def resolve_model_id(model_arg: str) -> str:
    key = (model_arg or "").strip().lower()
    if key in MODEL_MAP:
        return MODEL_MAP[key]
    if model_arg and model_arg.strip():
        return model_arg.strip()
    return os.environ.get("QWEN_TTS_MODEL_ID", MODEL_MAP["base"])


def check_status(model_id: str):
    required = ["qwen_tts", "torch", "soundfile", "huggingface_hub"]
    missing = [pkg for pkg in required if importlib.util.find_spec(pkg) is None]
    downloaded = False
    local_dir = os.environ.get("QWEN_TTS_MODEL_DIR") if model_id == MODEL_MAP["base"] else None
    if local_dir and os.path.isfile(os.path.join(local_dir, "config.json")):
        downloaded = True
    else:
        try:
            from huggingface_hub import try_to_load_from_cache
            cached = try_to_load_from_cache(repo_id=model_id, filename="config.json")
            downloaded = isinstance(cached, str) and os.path.isfile(cached)
        except Exception:
            downloaded = False
    return {
        "modelId": model_id,
        "modelDownloaded": downloaded,
        "depsInstalled": len(missing) == 0,
        "missingPackages": missing,
    }


def download_model(model_id: str):
    try:
        from huggingface_hub import snapshot_download
    except ImportError:
        sys.exit("Missing huggingface_hub. Install with: pip install -U huggingface_hub qwen-tts soundfile")
    print(f"Downloading {model_id} from Hugging Face...", flush=True)
    path = snapshot_download(repo_id=model_id)
    print(f"Downloaded {model_id} to {path}", flush=True)
    return path


def _load_model(model_id: str):
    try:
        import torch
        import soundfile as sf
        from qwen_tts import Qwen3TTSModel
    except ImportError as e:
        sys.exit(f"Missing Python package for Qwen3-TTS ({e}). Install with: pip install -U qwen-tts torch soundfile")

    st = check_status(model_id)
    if not st["modelDownloaded"]:
        download_model(model_id)

    use_cuda = torch.cuda.is_available()
    model_ref = (os.environ.get("QWEN_TTS_MODEL_DIR") if model_id == MODEL_MAP["base"] else None) or model_id
    kwargs = {
        "device_map": "cuda:0" if use_cuda else "cpu",
        "dtype": torch.bfloat16 if use_cuda else torch.float32,
    }
    return Qwen3TTSModel.from_pretrained(model_ref, **kwargs), sf


def clone_voice(ref_audio: str, ref_text: str, text: str, lang: str, out_path: str, model_id: str):
    if not os.path.isfile(ref_audio):
        sys.exit(f"Reference audio not found: {ref_audio}")
    model, sf = _load_model(model_id)
    wavs, sr = model.generate_voice_clone(
        text=text,
        language=lang,
        ref_audio=ref_audio,
        ref_text=ref_text if ref_text else None,
        x_vector_only_mode=(not bool(ref_text)),
    )
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    sf.write(out_path, wavs[0], sr)
    print(f"wrote {out_path}", flush=True)


def generate_custom_voice(speaker: str, text: str, lang: str, instruct: str, out_path: str, model_id: str):
    model, sf = _load_model(model_id)
    wavs, sr = model.generate_custom_voice(
        text=text,
        language=lang,
        speaker=speaker or "Aiden",
        instruct=instruct if instruct else None,
    )
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    sf.write(out_path, wavs[0], sr)
    print(f"wrote {out_path}", flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--status", action="store_true")
    ap.add_argument("--download", action="store_true")
    ap.add_argument("--model", default="base")
    ap.add_argument("--ref-audio", default="")
    ap.add_argument("--ref-text", default="")
    ap.add_argument("--speaker", default="")
    ap.add_argument("--instruct", default="")
    ap.add_argument("--text", default="")
    ap.add_argument("--lang", default="Spanish")
    ap.add_argument("--out", default="out.wav")
    args = ap.parse_args()

    model_id = resolve_model_id(args.model)

    if args.status:
        print(json.dumps(check_status(model_id)))
        return
    if args.download:
        download_model(model_id)
        return
    if args.speaker or model_id == MODEL_MAP["custom"]:
        if not args.text:
            ap.error("--text is required for CustomVoice synthesis")
        generate_custom_voice(args.speaker.strip() or "Aiden", args.text, args.lang, args.instruct.strip(), args.out, model_id)
        return
    if not args.ref_audio or not args.text:
        ap.error("--ref-audio and --text are required unless --status, --download, or --speaker is used")
    clone_voice(args.ref_audio, args.ref_text.strip(), args.text, args.lang, args.out, model_id)


if __name__ == "__main__":
    main()
