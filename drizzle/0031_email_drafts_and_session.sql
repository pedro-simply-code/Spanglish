ALTER TABLE "academy_messages" ADD COLUMN IF NOT EXISTS "session_id" text REFERENCES "class_sessions"("id") ON DELETE SET NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "message_drafts" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "to_emails" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "subject" text NOT NULL DEFAULT '',
  "body" text NOT NULL DEFAULT '',
  "attachments" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "session_id" text REFERENCES "class_sessions"("id") ON DELETE SET NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "message_drafts_user_idx" ON "message_drafts" ("user_id", "updated_at");