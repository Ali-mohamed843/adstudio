-- CreateEnum
CREATE TYPE "MessageKind" AS ENUM ('TEXT', 'ADDED', 'REMOVED');

-- DropIndex
DROP INDEX "Project_workspaceId_archivedAt_createdAt_id_idx";

-- CreateTable
CREATE TABLE "ProjectMember" (
    "projectId" UUID NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "addedByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectMember_pkey" PRIMARY KEY ("projectId","userId")
);

-- CreateTable
CREATE TABLE "ProjectInvite" (
    "projectId" UUID NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "invitedByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectInvite_pkey" PRIMARY KEY ("projectId","email")
);

-- CreateTable
CREATE TABLE "ChatMessage" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "requestId" UUID,
    "kind" "MessageKind" NOT NULL DEFAULT 'TEXT',
    "userId" TEXT NOT NULL,
    "subjectUserId" TEXT,
    "body" VARCHAR(1000) NOT NULL DEFAULT '',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProjectMember_workspaceId_userId_idx" ON "ProjectMember"("workspaceId", "userId");

-- CreateIndex
CREATE INDEX "ProjectInvite_workspaceId_email_idx" ON "ProjectInvite"("workspaceId", "email");

-- CreateIndex
CREATE INDEX "ChatMessage_projectId_id_idx" ON "ChatMessage"("projectId", "id" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "ChatMessage_workspaceId_requestId_key" ON "ChatMessage"("workspaceId", "requestId");

-- CreateIndex
CREATE INDEX "Project_workspaceId_archivedAt_updatedAt_id_idx" ON "Project"("workspaceId", "archivedAt", "updatedAt" DESC, "id" DESC);

-- AddForeignKey
ALTER TABLE "ProjectMember" ADD CONSTRAINT "ProjectMember_projectId_workspaceId_fkey" FOREIGN KEY ("projectId", "workspaceId") REFERENCES "Project"("id", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectInvite" ADD CONSTRAINT "ProjectInvite_projectId_workspaceId_fkey" FOREIGN KEY ("projectId", "workspaceId") REFERENCES "Project"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_projectId_workspaceId_fkey" FOREIGN KEY ("projectId", "workspaceId") REFERENCES "Project"("id", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Until now everyone in a workspace could open every project. Keep each one open for the
-- people who took part in it. Admins can open every chat, so none is left without a reader.
INSERT INTO "ProjectMember" ("projectId", "workspaceId", "userId", "addedByUserId")
SELECT "id", "workspaceId", "createdByUserId", "createdByUserId" FROM "Project"
UNION
SELECT p."id", p."workspaceId", j."createdByUserId", p."createdByUserId"
FROM "GenerationJob" j JOIN "Project" p ON p."id" = j."projectId"
UNION
SELECT p."id", p."workspaceId", f."uploadedByUserId", p."createdByUserId"
FROM "ProductPhoto" f JOIN "Project" p ON p."id" = f."projectId"
ON CONFLICT DO NOTHING;

-- Prisma cannot express this: words need a text and a request id, events need a person.
ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_kind_fields" CHECK (
  ("kind" = 'TEXT' AND length("body") > 0 AND "requestId" IS NOT NULL)
  OR ("kind" <> 'TEXT' AND "subjectUserId" IS NOT NULL)
);
