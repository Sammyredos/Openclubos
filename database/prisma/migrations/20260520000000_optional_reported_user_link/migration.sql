-- AlterTable
ALTER TABLE "UserReport" ALTER COLUMN "reporterId" DROP NOT NULL;
ALTER TABLE "UserReport" ALTER COLUMN "reportedId" DROP NOT NULL;
ALTER TABLE "UserReport" ADD COLUMN "reportedName" TEXT;
ALTER TABLE "UserReport" ADD COLUMN "reportedClub" TEXT;
ALTER TABLE "UserReport" ADD COLUMN "reportedHcp" TEXT;
ALTER TABLE "UserReport" ADD COLUMN "reporterName" TEXT;
ALTER TABLE "UserReport" ADD COLUMN "reporterEmail" TEXT;

-- DropForeignKey
ALTER TABLE "UserReport" DROP CONSTRAINT IF EXISTS "UserReport_reporterId_fkey";
ALTER TABLE "UserReport" DROP CONSTRAINT IF EXISTS "UserReport_reportedId_fkey";

-- AddForeignKey
ALTER TABLE "UserReport" ADD CONSTRAINT "UserReport_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "UserReport" ADD CONSTRAINT "UserReport_reportedId_fkey" FOREIGN KEY ("reportedId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
