"""
Makes the recorded voices of the games with the voices of Microsoft Edge's
"Read aloud" (edge-tts): Marta and Andrés from Guatemala.

Note: edge-tts uses the online service behind Edge's "Read aloud". It is not
an official Microsoft API, so it may stop working; Piper (piper_batch.py) is
the offline alternative.

Reads a JSON request written by generate-voices.ts:
  {"voices": {"female": {"voice": "es-GT-MartaNeural", "rate": "-5%"}, "male": {...}},
   "clips": [{"text": "...", "gender": "female", "out": ".../f-xxxx.mp3"}]}

Needs: pip install edge-tts
"""

import asyncio
import json
import sys
from pathlib import Path

import edge_tts


async def main() -> None:
    request = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    voices = request["voices"]
    clips = request["clips"]
    for index, clip in enumerate(clips, 1):
        setup = voices[clip["gender"]]
        out = Path(clip["out"])
        out.parent.mkdir(parents=True, exist_ok=True)
        # Saved to a temporary file first, so a failed request never leaves a broken clip.
        partial = out.with_suffix(".part")
        # A few tries: the online service sometimes drops a request.
        for attempt in range(3):
            try:
                await edge_tts.Communicate(clip["text"], setup["voice"], rate=setup.get("rate", "+0%")).save(str(partial))
                if partial.stat().st_size == 0:
                    raise RuntimeError("empty audio")
                partial.replace(out)
                break
            except Exception as error:  # noqa: BLE001
                partial.unlink(missing_ok=True)
                if attempt == 2:
                    raise
                print(f"  retrying ({error})", flush=True)
                await asyncio.sleep(2)
        print(f"[{index}/{len(clips)}] {clip['gender']}: {clip['text']}", flush=True)


if __name__ == "__main__":
    asyncio.run(main())
