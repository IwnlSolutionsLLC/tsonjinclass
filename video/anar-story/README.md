# Анар-Эрдэнийн түүх (~2:17, landscape + Instagram reel)

Two compositions, both 30 fps: `AnarStory` (1920×1080 landscape) and `AnarReel` (1080×1920 Instagram reel: each shot is a square crop of the scene over a blurred copy of itself, with the HUD, cards and captions kept clear of the Instagram UI). It is a narrated life-story video built with the
[claude-stickman-shorts](https://github.com/SyedBahjat/claude-stickman-shorts) Remotion engine (house style: stick
figures, muted palette, hard cuts, push-ins, word-synced captions). The voice is ElevenLabs Sodtsetseg, in Mongolian.

- `script_mn_2min.md`: the script with timestamps, tone notes, captions and visual cues.
- `scenes_prompts_mn.md`: scene-by-scene visual prompts with the Mongolian overlay text.
- `engine/`: the files this story adds to the engine:
  - the composition: `src/stories/anar/AnarStory.tsx`
  - the voice script: `stories/anar/lines.json`
  - the line lengths: `stories/anar/timeline.json`
  - the voice generator: `stories/anar/voice_ts.py`
  - the voice mp3s and caption JSONs: `public/`
- `audio.py`: music bed and SFX, ducked under the voice.

The rendered MP4 is not committed.

## Build

```bash
./setup.sh                      # clones the engine into .engine/, copies the story in, npm install, typecheck
cd .engine
# (optional) regenerate the voice:  ELEVENLABS_API_KEY=... python3 stories/anar/voice_ts.py
npx remotion render src/index.ts AnarStory out/raw.mp4 --crf=20   # or AnarReel for the 9:16 reel
python3 ../audio.py stories/anar/timeline.json public/captions out/bed.wav
ffmpeg -i out/raw.mp4 -i out/bed.wav -filter_complex \
  "[0:a][1:a]amix=inputs=2:normalize=0,loudnorm=I=-17:TP=-1.5:LRA=11[a]" \
  -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k anar-story.mp4
```

Notes:
- Captions use Montserrat, Oswald and JetBrains Mono with the **cyrillic** subset (the engine's defaults are latin-only).
- Brand names are spoken phonetically (`say` map in `lines.json`) but shown in their real spelling.
- In a sandbox behind a TLS proxy, Chromium must trust the proxy CA to load Google Fonts (add it to `~/.pki/nssdb`).
