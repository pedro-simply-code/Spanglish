"""
Makes the recorded voices of the games with Piper (free, runs offline).

Reads a JSON request written by generate-voices.ts:
  {"voices": {"female": {"model": "...", "speaker": null, "lengthScale": 1.08, "espeakVoice": "es-419"}, "male": {...}},
   "modelsDir": "...", "clips": [{"text": "...", "gender": "female", "out": ".../f-xxxx.mp3"}]}
Downloads each voice model once into modelsDir, then saves every clip as MP3.

Needs: pip install piper-tts lameenc
"""

import io
import json
import subprocess
import sys
import wave
from pathlib import Path

try:
    from piper_tts import PiperVoice, SynthesisConfig
except ImportError:  # piper-tts before the rename
    from piper import PiperVoice, SynthesisConfig

import lameenc


def ensure_model(name: str, models_dir: Path) -> Path:
    model = models_dir / f"{name}.onnx"
    if not model.exists():
        print(f"Downloading voice {name}…", flush=True)
        models_dir.mkdir(parents=True, exist_ok=True)
        module = "piper_tts.download_voices"
        try:
            __import__(module)
        except ImportError:
            module = "piper.download_voices"
        subprocess.run([sys.executable, "-m", module, "--download-dir", str(models_dir), name], check=True)
    return model


def to_mp3(wav_bytes: bytes) -> bytes:
    with wave.open(io.BytesIO(wav_bytes)) as source:
        rate = source.getframerate()
        frames = source.readframes(source.getnframes())
    encoder = lameenc.Encoder()
    encoder.set_bit_rate(64)
    encoder.set_in_sample_rate(rate)
    encoder.set_channels(1)
    encoder.set_quality(2)
    return encoder.encode(frames) + encoder.flush()


def main() -> None:
    request = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    models_dir = Path(request["modelsDir"])
    loaded = {}
    for gender, setup in request["voices"].items():
        voice = PiperVoice.load(str(ensure_model(setup["model"], models_dir)))
        if setup.get("espeakVoice"):
            # Latin American pronunciation even for a voice from Spain.
            voice.config.espeak_voice = setup["espeakVoice"]
        config = SynthesisConfig(speaker_id=setup.get("speaker"), length_scale=setup.get("lengthScale"))
        loaded[gender] = (voice, config)

    clips = request["clips"]
    for index, clip in enumerate(clips, 1):
        voice, config = loaded[clip["gender"]]
        buffer = io.BytesIO()
        with wave.open(buffer, "wb") as wav_file:
            voice.synthesize_wav(clip["text"], wav_file, syn_config=config)
        out = Path(clip["out"])
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_bytes(to_mp3(buffer.getvalue()))
        print(f"[{index}/{len(clips)}] {clip['gender']}: {clip['text']}", flush=True)


if __name__ == "__main__":
    main()
