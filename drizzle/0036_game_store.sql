CREATE TABLE IF NOT EXISTS "game_profiles" (
	"user_id" text PRIMARY KEY NOT NULL,
	"coins" integer DEFAULT 0 NOT NULL,
	"coins_earned" integer DEFAULT 0 NOT NULL,
	"avatar" jsonb,
	"equipped" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"replay_day" text,
	"replay_coins" integer DEFAULT 0 NOT NULL,
	"past_progress_paid" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "game_profiles_coins_check" CHECK ("game_profiles"."coins" >= 0)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "game_progress" (
	"user_id" text NOT NULL,
	"record_key" text NOT NULL,
	"stars" smallint NOT NULL,
	"score" integer DEFAULT 0 NOT NULL,
	"last_reward_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "game_progress_user_id_record_key_pk" PRIMARY KEY("user_id","record_key")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "game_purchases" (
	"user_id" text NOT NULL,
	"item_id" text NOT NULL,
	"price" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "game_purchases_user_id_item_id_pk" PRIMARY KEY("user_id","item_id")
);
--> statement-breakpoint
ALTER TABLE "game_profiles" ADD CONSTRAINT "game_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_progress" ADD CONSTRAINT "game_progress_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_purchases" ADD CONSTRAINT "game_purchases_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
