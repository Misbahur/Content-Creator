"""Merge the shared config (and a style override) into a new project's script.json.

  python scripts/merge_config.py <project-dir> [--style <style>] [--skill <skill-dir>]

shared/config.json holds what is the same for every style: the brand (watermark + CTA lines) and the
audio levels. styles/<style>/style.json may override any of it, and the project's own script.json wins
over both, so a single project can still change one value by hand.
"""
import argparse
import json
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent


def deep_merge(base, over):
    """over wins; dicts merge key by key, everything else (lists included) is replaced."""
    out = dict(base)
    for k, v in over.items():
        out[k] = deep_merge(out[k], v) if isinstance(v, dict) and isinstance(out.get(k), dict) else v
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('project')
    ap.add_argument('--style')
    ap.add_argument('--skill', default=str(SKILL))
    a = ap.parse_args()
    skill = Path(a.skill)
    project = Path(a.project) / 'script.json'
    script = json.loads(project.read_text(encoding='utf-8'))

    cfg = json.loads((skill / 'shared/config.json').read_text(encoding='utf-8'))
    if a.style:
        style_cfg = skill / 'styles' / a.style / 'style.json'
        if style_cfg.exists():
            cfg = deep_merge(cfg, json.loads(style_cfg.read_text(encoding='utf-8')))

    # project order first, then whatever the config adds (brand, audio, ...)
    merged = dict(script)
    for k, v in cfg.items():
        merged[k] = deep_merge(v, script[k]) if isinstance(v, dict) and isinstance(script.get(k), dict) else script.get(k, v)
    project.write_text(json.dumps(merged, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    print(f"{project}: brand + audio from shared/config.json" + (f" (style {a.style})" if a.style else ''))


if __name__ == '__main__':
    main()
