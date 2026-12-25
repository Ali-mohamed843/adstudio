-- CreateEnum
CREATE TYPE "AdFormat" AS ENUM ('SQUARE', 'PORTRAIT', 'LANDSCAPE');

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('QUEUED', 'RUNNING', 'DONE');

-- CreateEnum
CREATE TYPE "VersionStatus" AS ENUM ('PENDING', 'READY', 'FAILED');

-- CreateTable
CREATE TABLE "GenerationJob" (
    "id" UUID NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "projectId" UUID NOT NULL,
    "requestId" UUID NOT NULL,
    "photoId" UUID,
    "prompt" VARCHAR(1000) NOT NULL,
    "format" "AdFormat" NOT NULL,
    "status" "JobStatus" NOT NULL DEFAULT 'QUEUED',
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMPTZ(3),

    CONSTRAINT "GenerationJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdVersion" (
    "id" UUID NOT NULL,
    "jobId" UUID NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "projectId" UUID NOT NULL,
    "index" INTEGER NOT NULL,
    "status" "VersionStatus" NOT NULL DEFAULT 'PENDING',
    "failure" VARCHAR(200),
    "publicId" TEXT,
    "version" TEXT,
    "width" INTEGER,
    "height" INTEGER,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "settledAt" TIMESTAMPTZ(3),

    CONSTRAINT "AdVersion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GenerationJob_projectId_createdAt_idx" ON "GenerationJob"("projectId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "GenerationJob_workspaceId_status_createdAt_idx" ON "GenerationJob"("workspaceId", "status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "GenerationJob_workspaceId_requestId_key" ON "GenerationJob"("workspaceId", "requestId");

-- CreateIndex
CREATE UNIQUE INDEX "AdVersion_publicId_key" ON "AdVersion"("publicId");

-- CreateIndex
CREATE INDEX "AdVersion_projectId_createdAt_idx" ON "AdVersion"("projectId", "createdAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "AdVersion_jobId_index_key" ON "AdVersion"("jobId", "index");

-- AddForeignKey
ALTER TABLE "GenerationJob" ADD CONSTRAINT "GenerationJob_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GenerationJob" ADD CONSTRAINT "GenerationJob_projectId_workspaceId_fkey" FOREIGN KEY ("projectId", "workspaceId") REFERENCES "Project"("id", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GenerationJob" ADD CONSTRAINT "GenerationJob_photoId_fkey" FOREIGN KEY ("photoId") REFERENCES "ProductPhoto"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdVersion" ADD CONSTRAINT "AdVersion_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "GenerationJob"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdVersion" ADD CONSTRAINT "AdVersion_projectId_workspaceId_fkey" FOREIGN KEY ("projectId", "workspaceId") REFERENCES "Project"("id", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;
