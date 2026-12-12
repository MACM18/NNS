CREATE TABLE "email_delivery_policy" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "updates_enabled" BOOLEAN NOT NULL DEFAULT true,
    "categories" JSONB NOT NULL DEFAULT '{}'::jsonb,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_delivery_policy_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "email_recipient_opt_outs" (
    "id" TEXT NOT NULL,
    "recipient_hash" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "email_recipient_opt_outs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "email_recipient_opt_outs_recipient_category_key"
ON "email_recipient_opt_outs"("recipient_hash", "category");

CREATE INDEX "email_recipient_opt_outs_category_idx"
ON "email_recipient_opt_outs"("category");
