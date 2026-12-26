-- AlterTable
ALTER TABLE "GenerationJob" ADD COLUMN     "attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "leaseUntil" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- DropIndex
DROP INDEX "AdVersion_projectId_createdAt_idx";

-- DropIndex
DROP INDEX "GenerationJob_projectId_createdAt_idx";

-- DropIndex
DROP INDEX "GenerationJob_workspaceId_status_createdAt_idx";

-- DropIndex
DROP INDEX "ProductPhoto_projectId_createdAt_idx";

-- CreateIndex
CREATE INDEX "AdVersion_projectId_status_id_idx" ON "AdVersion"("projectId", "status", "id" DESC);

-- CreateIndex
CREATE INDEX "AdVersion_workspaceId_status_id_idx" ON "AdVersion"("workspaceId", "status", "id" DESC);

-- CreateIndex
CREATE INDEX "GenerationJob_projectId_id_idx" ON "GenerationJob"("projectId", "id" DESC);

-- CreateIndex
CREATE INDEX "GenerationJob_status_leaseUntil_idx" ON "GenerationJob"("status", "leaseUntil");

-- CreateIndex
CREATE INDEX "ProductPhoto_projectId_id_idx" ON "ProductPhoto"("projectId", "id" DESC);
