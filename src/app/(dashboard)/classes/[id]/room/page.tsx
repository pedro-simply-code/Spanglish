import type { Metadata } from "next";
import { Suspense } from "react";
import { randomUUID } from "node:crypto";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { AppCardSkeleton } from "@/components/ui/app-card-skeleton";
import { getJoinState, loadClassForActor, type LiveClass } from "@/features/classes";
import { ClassRoom } from "@/features/classroom";
import { appNow } from "@/lib/app-clock";
import { getActorWithPermission } from "@/server/auth/session";
import { getClassPolicy } from "@/server/classes/class-policy";
import { getClassView } from "@/server/classes/class-repository";
import { markJoinedFromToken } from "@/server/classes/attendance";
import {
  buildGuestJoinUrl,
  parseGuestJoinToken,
} from "@/server/classes/guest-join";
import {
  createMeetingToken,
  getMeetingProviderLabel,
  getMeetingTokenExpiry,
  isMeetingConfigured,
  resolveClassroomVideo,
} from "@/server/classes/meeting";
import { getRecordingClientConfig } from "@/server/storage/recordings";
import { getAccountAvatarUrl } from "@/lib/account-avatar";
import { env } from "@/env";
import { isClassBroadcastLive } from "@/server/classes/broadcast-live";
import {
  isClassLiveSessionActive,
  wasClassLiveSessionEnded,
} from "@/server/classes/class-live-session";
import { academyDayKey } from "@/server/classes/manager-rooms";
import {
  canModerateClassroom,
  isAssignedClassTeacher,
  isStaffClassAudience,
} from "@/server/classes/class-teacher";
import { isClassOpenForStudents } from "@/server/classes/teacher-presence";
import { getWaitingRoomStatus } from "@/server/classes/waiting-room";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("classroom");
  return {
    title: t("meta.title"),
    description: t("meta.description"),
  };
}

type ClassRoomPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ join?: string; name?: string }>;
};

export default function ClassRoomPage({ params, searchParams }: ClassRoomPageProps) {
  return (
    <Suspense fallback={<AppCardSkeleton />}>
      <ClassRoomContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ClassRoomContent({ params, searchParams }: ClassRoomPageProps) {
  await connection();
  const t = await getTranslations("classroom");
  const { id } = await params;
  const query = await searchParams;
  const guestToken = query.join?.trim();
  const guestNameParam = query.name?.trim();

  const actor = await getActorWithPermission("classes:join-own");
  let guestViewer = false;
  let guestSelfServeMedia = false;
  let viewerId = actor?.userId ?? "";
  let viewerName = actor?.name ?? "";
  let item: LiveClass | null = null;

  const guestJoin = guestToken ? parseGuestJoinToken(guestToken, id) : null;

  if (guestJoin) {
    const owned = await getClassView(id);
    if (owned) {
      item = owned;
      guestViewer = true;
      if (guestJoin.kind === "staff") {
        if (!actor || actor.userId !== guestJoin.staffUserId) {
          if (!actor) {
            redirect(`/login?next=${encodeURIComponent(`/classes/${id}/room?join=${encodeURIComponent(guestToken!)}`)}`);
          }
          notFound();
        }
        guestSelfServeMedia = true;
        viewerId = `guest-staff-${guestJoin.staffUserId}`;
        viewerName = actor.name;
      } else if (actor && item && isStaffClassAudience(actor, item)) {
        guestSelfServeMedia = true;
        viewerId = `guest-staff-${actor.userId}`;
        viewerName = actor.name;
      } else {
        viewerId = `guest-${randomUUID()}`;
        viewerName = guestNameParam || t("guest.defaultName");
      }
    }
  } else if (actor) {
    item = await loadClassForActor(id, actor);
  }

  if (!item) {
    if (!actor) {
      redirect(guestToken ? "/login" : "/classes");
    }
    notFound();
  }

  const policy = getClassPolicy();
  const now = appNow();
  const isAssignedTeacher = Boolean(actor && isAssignedClassTeacher(actor, item));
  const join = getJoinState(item, now, policy, undefined, {
    isAssignedTeacher,
  });

  const canModerate = Boolean(actor && canModerateClassroom(actor, item));
  const staffAudience = Boolean(actor && isStaffClassAudience(actor, item));

  if (staffAudience && !canModerate && actor) {
    const broadcastLive = await isClassBroadcastLive(item, now);
    if (!broadcastLive) {
      const day = academyDayKey(new Date(item.startsAt));
      redirect(
        actor.activeRole === "manager" ? `/manager/rooms?date=${day}` : `/classes/${id}`,
      );
    }
  }

  if (staffAudience && actor) {
    guestSelfServeMedia = true;
    viewerId = `guest-staff-${actor.userId}`;
    viewerName = actor.name;
  }
  const requireTeacherStart = env.CLASS_TEACHER_STARTS_SESSION;
  const canEndLiveSession = Boolean(isAssignedTeacher && requireTeacherStart);
  // The teacher (and staff) go in once the class is started; students also
  // need the teacher to be in the room right now.
  const liveSessionActive =
    !requireTeacherStart ||
    (isAssignedTeacher || staffAudience ? await isClassLiveSessionActive(id) : await isClassOpenForStudents(id));
  const teacherMustStartSession = Boolean(
    join.canJoin && requireTeacherStart && !liveSessionActive && isAssignedTeacher,
  );
  const awaitingTeacherSession = Boolean(
    join.canJoin && requireTeacherStart && !liveSessionActive && !isAssignedTeacher,
  );
  // The teacher closed the call on purpose (not a dropped connection).
  const liveSessionEnded = awaitingTeacherSession && (await wasClassLiveSessionEnded(id));

  const waitingRoomEnabled = env.CLASS_WAITING_ROOM && join.canJoin && liveSessionActive;
  const admittedToLiveKit =
    !waitingRoomEnabled ||
    guestViewer ||
    canModerate ||
    (actor ? (await getWaitingRoomStatus(id, actor.userId)) === "approved" : false);
  const waitingInLobby = Boolean(
    waitingRoomEnabled && join.canJoin && actor && !guestViewer && !canModerate && !admittedToLiveKit,
  );

  const token = join.canJoin && actor
    ? createMeetingToken({
        room: item.meetingRoom,
        classId: item.id,
        viewerId: actor.userId,
        nowIso: now,
      })
    : null;

  const viewerAvatarUrl = getAccountAvatarUrl(viewerId, actor?.image);

  const video =
    join.canJoin &&
    liveSessionActive &&
    admittedToLiveKit &&
    !teacherMustStartSession &&
    !awaitingTeacherSession
      ? await resolveClassroomVideo({
          room: item.meetingRoom,
          classId: item.id,
          viewerId,
          viewerName,
          avatarUrl: viewerAvatarUrl,
          guest: guestViewer && !guestSelfServeMedia,
        })
      : { mode: "local" as const, liveKit: null };

  // Attendance fallback when LiveKit webhooks are not configured.
  if (video.liveKit && actor && !guestViewer) {
    await markJoinedFromToken(item.id, actor.userId);
  }

  const canShareGuestLink = Boolean(actor && join.canJoin && canModerate);

  const guestJoinUrl = canShareGuestLink ? buildGuestJoinUrl(item.id, now) : null;

  return (
    <ClassRoom
      item={item}
      now={now}
      policy={policy}
      viewerName={viewerName}
      providerLabel={getMeetingProviderLabel(t)}
      providerConfigured={isMeetingConfigured()}
      videoMode={video.mode}
      liveKit={video.liveKit}
      recordingConfig={getRecordingClientConfig()}
      tokenExpiresAt={token ? getMeetingTokenExpiry(now) : null}
      guestJoinUrl={guestJoinUrl}
      guestViewer={guestViewer}
      guestSelfServeMedia={guestSelfServeMedia}
      canModerate={canModerate}
      waitingInLobby={waitingInLobby}
      viewerAvatarUrl={viewerAvatarUrl}
      teacherMustStartSession={teacherMustStartSession}
      awaitingTeacherSession={awaitingTeacherSession}
      liveSessionEnded={liveSessionEnded}
      liveSessionActive={liveSessionActive}
      canEndLiveSession={canEndLiveSession}
      isAssignedTeacher={isAssignedTeacher}
    />
  );
}