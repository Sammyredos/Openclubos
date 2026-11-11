-- CreateIndex
CREATE INDEX IF NOT EXISTS "AuditLog_action_resource_createdAt_idx" ON "AuditLog"("action", "resource", "createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AuditLog_resource_createdAt_idx" ON "AuditLog"("resource", "createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "TournamentEmailLog_tournamentId_emailType_sentAt_idx" ON "TournamentEmailLog"("tournamentId", "emailType", "sentAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "UserReport_reporterId_reportedId_createdAt_idx" ON "UserReport"("reporterId", "reportedId", "createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "DirectMessage_senderId_receiverId_createdAt_idx" ON "DirectMessage"("senderId", "receiverId", "createdAt");

