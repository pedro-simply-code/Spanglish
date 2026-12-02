-- Library form practice: assignments not tied to a class session.
ALTER TABLE "assignments" ALTER COLUMN "session_id" DROP NOT NULL;

-- Demo travel quiz is library practice students can open without a class.
UPDATE "materials"
SET "moderation" = 'approved'
WHERE "id" = 'mat-travel-quiz' AND "visibility" = 'global';