/*
 * Records the voices of "Moldea tu camino": every sentence of the people (a
 * woman's or a man's voice, as the character) and the student's sentences in
 * both voices (for the avatar). The MP3s go to public/audio/voices and
 * src/lib/voice-clips.json lists them; the game plays a clip when there is
 * one and the browser's voice otherwise.
 *
 * Two ways to record (the files are the same for the game):
 *   - Edge (default): Marta and Andrés from Guatemala, the voices of Edge's
 *     "Read aloud" (edge-tts, needs internet). Not an official Microsoft API:
 *     it may stop working some day.   pip install edge-tts
 *   - Piper (--piper): free voices that run offline (a woman from Mexico, a
 *     man with Latin American pronunciation). pip install piper-tts lameenc
 *     Its models are downloaded once into scripts/voices/models (not in git).
 *
 * Usage:
 *   pnpm voices:clay a1-hotel           one level (or several ids)
 *   pnpm voices:clay all                all levels
 *   pnpm voices:clay a1-hotel --force   record again (e.g. after changing the voices)
 *   pnpm voices:clay a1-hotel --piper   record with Piper
 *   pnpm voices:clay all --list         only show what would be recorded
 *   pnpm voices:clay all --clean        also delete clips no sentence uses anymore (texts that changed)
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { CLAY_LEVELS, claySpokenLines } from "@/features/games/data/clay-path";
import { voiceClipName, type ClipGender } from "@/lib/voice-clips";

/** Edge voices from Guatemala, a little slower than normal for learners. */
const EDGE_VOICES: Record<ClipGender, { voice: string; rate: string }> = {
  female: { voice: "es-GT-MartaNeural", rate: "-5%" },
  male: { voice: "es-GT-AndresNeural", rate: "-5%" },
};

/*
 * The Piper voices: a woman from Mexico, and the man of the "sharvard" model
 * (speaker 0 = "M"). Both read with Latin American pronunciation ("es-419":
 * "gracias" with s, not the Spanish z sound).
 */
const PIPER_VOICES: Record<ClipGender, { model: string; speaker: number | null; lengthScale: number; espeakVoice: string }> = {
  female: { model: "es_MX-claude-high", speaker: null, lengthScale: 1.08, espeakVoice: "es-419" },
  male: { model: "es_ES-sharvard-medium", speaker: 0, lengthScale: 1.05, espeakVoice: "es-419" },
};

const root = process.cwd();
const outDir = path.join(root, "public", "audio", "voices");
const modelsDir = path.join(root, "scripts", "voices", "models");
const manifestPath = path.join(root, "src", "lib", "voice-clips.json");

const args = process.argv.slice(2);
const force = args.includes("--force");
const engine = args.includes("--piper") ? "piper" : "edge";
const listOnly = args.includes("--list");
const clean = args.includes("--clean");
const ids = args.filter((arg) => !arg.startsWith("--"));
if (!ids.length) {
  console.error("Which levels? e.g. pnpm voices:clay a1-hotel  (or: all)");
  process.exit(1);
}
const levels = ids.includes("all") ? CLAY_LEVELS : CLAY_LEVELS.filter((level) => ids.includes(level.id));
const unknown = ids.filter((id) => id !== "all" && !CLAY_LEVELS.some((level) => level.id === id));
if (unknown.length) {
  console.error(`Unknown level ids: ${unknown.join(", ")}. Ids: ${CLAY_LEVELS.map((level) => level.id).join(", ")}`);
  process.exit(1);
}

// Every clip once (the same sentence in the same voice is shared).
const clips = new Map<string, { text: string; gender: ClipGender; out: string }>();
for (const level of levels) {
  for (const line of claySpokenLines(level)) {
    const genders: ClipGender[] = line.voice === "student" ? ["female", "male"] : [line.voice];
    for (const gender of genders) {
      const name = voiceClipName(line.text, gender);
      clips.set(name, { text: line.text, gender, out: path.join(outDir, `${name}.mp3`) });
    }
  }
}
const todo = [...clips.values()].filter((clip) => force || !existsSync(clip.out));
console.log(`${levels.map((level) => level.id).join(", ")}: ${clips.size} clips, ${todo.length} to record (${engine}).`);
if (listOnly) {
  for (const clip of todo) console.log(`  ${clip.gender}: ${clip.text}`);
  process.exit(0);
}

if (todo.length) {
  mkdirSync(outDir, { recursive: true });
  const request = path.join(tmpdir(), `spanglish-voices-${Date.now()}.json`);
  const voices = engine === "edge" ? EDGE_VOICES : PIPER_VOICES;
  writeFileSync(request, JSON.stringify({ voices, modelsDir, clips: todo }), "utf8");
  const python = process.env.PYTHON ?? (process.platform === "win32" ? "python" : "python3");
  const batch = engine === "edge" ? "edge_batch.py" : "piper_batch.py";
  const run = spawnSync(python, [path.join(root, "scripts", "voices", batch), request], { stdio: "inherit" });
  if (run.status !== 0) {
    console.error(engine === "edge" ? "edge-tts failed. Is it installed (pip install edge-tts) and is there internet?" : "Piper failed. Is it installed?  pip install piper-tts lameenc");
    process.exit(run.status ?? 1);
  }
}

// Old clips (their sentence changed): only with --clean, and only when every level was checked.
if (clean) {
  if (!ids.includes("all")) {
    console.error("--clean needs all the levels: pnpm voices:clay all --clean");
    process.exit(1);
  }
  for (const file of existsSync(outDir) ? readdirSync(outDir) : []) {
    if (file.endsWith(".mp3") && !clips.has(file.slice(0, -4))) {
      rmSync(path.join(outDir, file));
      console.log(`Deleted old clip ${file}`);
    }
  }
}

// The list of clips the game can play (every MP3 in the folder).
const files = existsSync(outDir)
  ? readdirSync(outDir)
      .filter((file) => file.endsWith(".mp3"))
      .map((file) => file.slice(0, -4))
      .sort()
  : [];
writeFileSync(manifestPath, `${JSON.stringify({ files }, null, 2)}\n`, "utf8");
console.log(`Done: ${files.length} clips listed in src/lib/voice-clips.json`);
