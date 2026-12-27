#!/usr/bin/env python3
"""Silent-prototype timing from cues.script.json. Marks source=null: these times are NOT beats. usage: prototype_beatmap.py EPISODE_DIR [seconds]"""
import json, pathlib, sys
ep = pathlib.Path(sys.argv[1]); D = float(sys.argv[2]) if len(sys.argv) > 2 else 30.0
c = json.loads((ep/"cues.script.json").read_text())["cues"]
(ep/"beatmap.json").write_text(json.dumps(dict(source=None, start=0, note="VISUAL PROTOTYPE: no audio supplied, times are not musical", fps=30, duration=D, cues={x["name"]: round(x["at"]*D, 3) for x in c}), indent=1))
