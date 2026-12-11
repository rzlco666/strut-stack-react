ALTER TABLE "workspaces" ADD COLUMN "record_next_seq" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "workspaces" ADD COLUMN "approval_next_seq" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
CREATE INDEX "user_roles_user_idx" ON "user_roles" USING btree ("user_id","workspace_id");