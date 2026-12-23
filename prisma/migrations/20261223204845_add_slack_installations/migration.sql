-- CreateTable
CREATE TABLE "SlackInstallation" (
    "team_id" TEXT NOT NULL,
    "team_name" TEXT,
    "bot_user_id" TEXT,
    "installation" JSONB NOT NULL,
    "installed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SlackInstallation_pkey" PRIMARY KEY ("team_id")
);
