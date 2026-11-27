#!/usr/bin/env python3
"""Generate the Mongolian voice-over with ElevenLabs word timings.

    ELEVENLABS_API_KEY=... python3 stories/anar/voice_ts.py [--only 03,07]

For each line in lines.json: speak the text with brand names replaced by their spoken form ("say"),
save public/audio/voice/anar-NN.mp3, and write public/captions/anar-NN.json as @remotion/captions
Caption[] in the DISPLAY spelling (IWNL, AI, eSIM...), timed from the character alignment.
"""
import base64, json, os, pathlib, sys, urllib.request, urllib.error

ROOT = pathlib.Path(__file__).resolve().parents[2]
CFG = json.loads((ROOT / "stories/anar/lines.json").read_text())
KEY = os.environ.get("ELEVENLABS_API_KEY") or sys.exit("Set ELEVENLABS_API_KEY")
only = set(sys.argv[sys.argv.index("--only") + 1].split(",")) if "--only" in sys.argv else None
(ROOT / "public/audio/voice").mkdir(parents=True, exist_ok=True)
(ROOT / "public/captions").mkdir(parents=True, exist_ok=True)


def tts(text):
    body = {"text": text, "model_id": CFG["model"], "language_code": "mn",
            "voice_settings": {"stability": 0.4, "similarity_boost": 0.8, "style": 0.35, "use_speaker_boost": True, "speed": 1.08}}
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{CFG['voice_id']}/with-timestamps?output_format=mp3_44100_128",
                                 data=json.dumps(body).encode(), method="POST",
                                 headers={"xi-api-key": KEY, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=180) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        sys.exit(f"HTTP {e.code}: {e.read().decode()[:300]}")


summary = {}
for line in CFG["lines"]:
    if only and line["id"] not in only:
        continue
    shown = line["text"].split()
    spoken_groups = [CFG["say"].get(tok, tok).split() for tok in shown]
    spoken_text = " ".join(w for g in spoken_groups for w in g)
    res = tts(spoken_text)
    (ROOT / f"public/audio/voice/anar-{line['id']}.mp3").write_bytes(base64.b64decode(res["audio_base64"]))
    al = res.get("normalized_alignment") or res["alignment"]
    chars, st, en = al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]
    # spoken word spans from the character alignment
    words, cur = [], None
    for c, a, b in zip(chars, st, en):
        if c.isspace():
            if cur: words.append(cur); cur = None
            continue
        cur = [a, b] if cur is None else [cur[0], b]
    if cur: words.append(cur)
    n_spoken = sum(len(g) for g in spoken_groups)
    if len(words) != n_spoken:
        print(f"  ! {line['id']}: {len(words)} aligned words vs {n_spoken} spoken; falling back to even spread")
        total = en[-1]
        words = [[total * i / n_spoken, total * (i + 1) / n_spoken] for i in range(n_spoken)]
    caps, k = [], 0
    for i, (tok, g) in enumerate(zip(shown, spoken_groups)):
        a, b = words[k][0], words[k + len(g) - 1][1]
        k += len(g)
        caps.append({"text": (" " if i else "") + tok, "startMs": round(a * 1000), "endMs": round(b * 1000),
                     "timestampMs": round((a + b) * 500), "confidence": None})
    (ROOT / f"public/captions/anar-{line['id']}.json").write_text(json.dumps(caps, ensure_ascii=False))
    dur = en[-1]
    summary[line["id"]] = round(dur, 2)
    print(f"{line['id']}  {dur:5.2f}s  {line['text'][:60]}")
print("total speech", round(sum(summary.values()), 1), "s")
