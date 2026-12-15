#!/bin/sh
# Build the studio's Python env (.venv) and check the tools.
#   ./setup.sh           core (engine, renderer, Whisper timing, ElevenLabs voice)
#   ./setup.sh --kokoro  core + the free local voice (Kokoro, ~1 GB with PyTorch and the model)
# Needs: uv, ffmpeg, node (brew install uv ffmpeg node). See docs/1-INSTALL.md.
set -e
cd "$(dirname "$0")"
command -v uv >/dev/null || { echo "install uv: brew install uv"; exit 1; }
command -v ffmpeg >/dev/null || { echo "install ffmpeg: brew install ffmpeg"; exit 1; }
command -v node >/dev/null || { echo "install node: brew install node"; exit 1; }
[ -d .venv ] || uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -r requirements.txt
.venv/bin/python -m playwright install chromium
if [ "$1" = "--kokoro" ]; then
  command -v espeak-ng >/dev/null || echo "tip: brew install espeak-ng (better pronunciation of unusual words)"
  uv pip install --python .venv/bin/python -r requirements-kokoro.txt
  if [ ! -f voice/models/kokoro/kokoro-v1_0.pth ]; then   # fetch the model once from Hugging Face
    .venv/bin/python - <<'PY'
from huggingface_hub import snapshot_download
import shutil, pathlib
src = pathlib.Path(snapshot_download('hexgrad/Kokoro-82M', allow_patterns=['config.json', 'kokoro-v1_0.pth', 'voices/*.pt']))
dst = pathlib.Path('voice/models/kokoro'); (dst/'voices').mkdir(parents=True, exist_ok=True)
for f in ['config.json', 'kokoro-v1_0.pth']: shutil.copy(src/f, dst/f)
for f in (src/'voices').glob('*.pt'): shutil.copy(f, dst/'voices'/f.name)
PY
  fi
  .venv/bin/python -c "import kokoro; print('local voice (Kokoro) ready')"
fi
.venv/bin/python -c "import playwright, cv2, scipy, soundfile, faster_whisper, yt_dlp; print('studio env ready')"
