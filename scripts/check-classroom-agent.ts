/**
 * Verifies LiveKit agent dispatch setup (no secrets printed).
 *   pnpm exec tsx --env-file=.env scripts/check-classroom-agent.ts [roomName]
 */
import { sanitizeLiveKitRoomName } from "../src/server/classes/livekit";
import {
  ensureClassroomAgentDispatch,
  releaseClassroomAgentFromRoom,
} from "../src/server/classes/livekit-agent-dispatch";
import { isClassroomAgentConfigured, isLiveKitConfigured } from "../src/server/classes/livekit";
import { env } from "../src/env";

const roomArg = process.argv[2]?.trim();
const roomName = sanitizeLiveKitRoomName(roomArg || "class-smoke-test");

console.log("LiveKit configured:", isLiveKitConfigured());
console.log("Classroom agent configured:", isClassroomAgentConfigured());
if (!isLiveKitConfigured() || !isClassroomAgentConfigured()) {
  process.exit(1);
}

console.log("Agent name set:", Boolean(env.CLASSROOM_AGENT_NAME));
console.log("Room:", roomName);

async function main() {
  const dispatch = await ensureClassroomAgentDispatch(roomName, "00000000-0000-0000-0000-000000000001");
  console.log("Dispatch:", dispatch.ok, dispatch.message);

  await new Promise((resolve) => setTimeout(resolve, 2000));

  const release = await releaseClassroomAgentFromRoom(roomName);
  console.log("Release:", release.ok, release.message);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});