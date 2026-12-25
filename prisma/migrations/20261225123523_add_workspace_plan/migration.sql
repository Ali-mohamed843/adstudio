-- CreateEnum
CREATE TYPE "PlanId" AS ENUM ('free', 'pro', 'team');

-- AlterTable
ALTER TABLE "Workspace" ADD COLUMN     "plan" "PlanId" NOT NULL DEFAULT 'free',
ADD COLUMN     "planPastDue" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "planPeriodEnd" TIMESTAMPTZ(3),
ADD COLUMN     "planPeriodStart" TIMESTAMPTZ(3);
