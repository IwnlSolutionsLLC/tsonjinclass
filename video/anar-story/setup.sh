#!/usr/bin/env bash
# Clone the stickman-shorts engine and drop this story into it.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ENGINE="${1:-$HERE/.engine}"
[ -d "$ENGINE" ] || git clone https://github.com/SyedBahjat/claude-stickman-shorts "$ENGINE"
cp -r "$HERE/engine/." "$ENGINE/"
cd "$ENGINE"
grep -q AnarStory src/Root.tsx || python3 - <<'P'
p = "src/Root.tsx"; s = open(p).read()
s = s.replace('import { Starter,', 'import { AnarReel, AnarStory, ANAR_TOTAL } from "./stories/anar/AnarStory";\nimport { Starter,', 1)
s = s.replace('    <Still id="Banner"', '    <Composition id="AnarStory" component={AnarStory} durationInFrames={ANAR_TOTAL} fps={30} width={1920} height={1080} />\n    <Composition id="AnarReel" component={AnarReel} durationInFrames={ANAR_TOTAL} fps={30} width={1080} height={1920} />\n    <Still id="Banner"', 1)
open(p, "w").write(s)
P
npm install
npm run typecheck
echo "Engine ready at $ENGINE"
