-- CreateEnum
CREATE TYPE "JobKind" AS ENUM ('GENERATE', 'EDIT');

-- AlterTable
ALTER TABLE "GenerationJob" ADD COLUMN     "kind" "JobKind" NOT NULL DEFAULT 'GENERATE',
ADD COLUMN     "rootId" UUID,
ADD COLUMN     "sourceId" UUID;

-- CreateIndex
CREATE INDEX "GenerationJob_rootId_idx" ON "GenerationJob"("rootId");

-- CreateIndex
CREATE INDEX "GenerationJob_sourceId_idx" ON "GenerationJob"("sourceId");

-- AddForeignKey
ALTER TABLE "GenerationJob" ADD CONSTRAINT "GenerationJob_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "AdVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GenerationJob" ADD CONSTRAINT "GenerationJob_rootId_fkey" FOREIGN KEY ("rootId") REFERENCES "AdVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
