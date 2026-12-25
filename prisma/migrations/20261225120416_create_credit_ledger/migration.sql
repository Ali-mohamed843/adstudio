-- CreateEnum
CREATE TYPE "CreditEntryKind" AS ENUM ('GRANT', 'EXPIRE', 'RESERVE', 'REFUND');

-- AlterTable
ALTER TABLE "Workspace" ADD COLUMN     "creditBalance" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "CreditEntry" (
    "id" UUID NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "key" VARCHAR(120) NOT NULL,
    "kind" "CreditEntryKind" NOT NULL,
    "amount" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "userId" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CreditEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FreeCreditClaim" (
    "userId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FreeCreditClaim_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE INDEX "CreditEntry_workspaceId_createdAt_idx" ON "CreditEntry"("workspaceId", "createdAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "CreditEntry_workspaceId_key_key" ON "CreditEntry"("workspaceId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "FreeCreditClaim_workspaceId_key" ON "FreeCreditClaim"("workspaceId");

-- AddForeignKey
ALTER TABLE "CreditEntry" ADD CONSTRAINT "CreditEntry_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FreeCreditClaim" ADD CONSTRAINT "FreeCreditClaim_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Prisma cannot express these. They hold even if application code is wrong.
ALTER TABLE "Workspace" ADD CONSTRAINT "Workspace_creditBalance_not_negative" CHECK ("creditBalance" >= 0);
ALTER TABLE "CreditEntry" ADD CONSTRAINT "CreditEntry_amount_sign" CHECK (
  ("kind" IN ('GRANT', 'REFUND') AND "amount" > 0) OR ("kind" IN ('EXPIRE', 'RESERVE') AND "amount" < 0)
);
