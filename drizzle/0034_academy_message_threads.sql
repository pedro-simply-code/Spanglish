ALTER TABLE "academy_messages" ADD COLUMN IF NOT EXISTS "thread_id" text;

UPDATE "academy_messages" SET "thread_id" = "id" WHERE "thread_id" IS NULL;

-- Group existing class-linked mail between the same two people per session.
WITH pairs AS (
  SELECT
    id,
    session_id,
    LEAST(sender_user_id, recipient_user_id) AS u1,
    GREATEST(sender_user_id, recipient_user_id) AS u2,
    created_at
  FROM "academy_messages"
  WHERE session_id IS NOT NULL
),
roots AS (
  SELECT DISTINCT ON (session_id, u1, u2)
    id AS thread_root,
    session_id,
    u1,
    u2
  FROM pairs
  ORDER BY session_id, u1, u2, created_at ASC
)
UPDATE "academy_messages" m
SET "thread_id" = r.thread_root
FROM pairs p
JOIN roots r ON p.session_id = r.session_id AND p.u1 = r.u1 AND p.u2 = r.u2
WHERE m.id = p.id AND m.session_id IS NOT NULL;

ALTER TABLE "academy_messages" ALTER COLUMN "thread_id" SET NOT NULL;

CREATE INDEX IF NOT EXISTS "academy_messages_thread_idx" ON "academy_messages" ("thread_id", "created_at");