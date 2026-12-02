ALTER TYPE "public"."payment_method" ADD VALUE 'pocket' BEFORE 'bank_transfer';--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "opening_pocket" numeric(15, 0);