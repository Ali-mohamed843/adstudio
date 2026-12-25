-- AlterEnum
ALTER TYPE "JobKind" ADD VALUE 'EXTEND';

-- CreateTable
CREATE TABLE "AdHeadline" (
    "versionId" UUID NOT NULL,
    "content" JSONB NOT NULL,
    "updatedByUserId" TEXT NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "AdHeadline_pkey" PRIMARY KEY ("versionId")
);

-- AddForeignKey
ALTER TABLE "AdHeadline" ADD CONSTRAINT "AdHeadline_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "AdVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
