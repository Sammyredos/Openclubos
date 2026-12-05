$ErrorActionPreference = "Continue"
$RepoRoot = "c:\Users\samue\Desktop\Openclubos"
$LogFile = Join-Path $RepoRoot "database\scripts\daily-sync.log"

Set-Location $RepoRoot

$Timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss zzz"
"========================================" | Out-File -FilePath $LogFile -Append -Encoding utf8
"[$Timestamp] Starting Daily Golf Course Sync" | Out-File -FilePath $LogFile -Append -Encoding utf8

node database/scripts/sync-golfcourseapi-only.mjs 2>&1 | Out-File -FilePath $LogFile -Append -Encoding utf8
$SyncExit = $LASTEXITCODE
"[$Timestamp] sync-golfcourseapi-only.mjs exited with code $SyncExit" | Out-File -FilePath $LogFile -Append -Encoding utf8

node database/scripts/export-courses-snapshot.mjs 2>&1 | Out-File -FilePath $LogFile -Append -Encoding utf8
$ExportExit = $LASTEXITCODE
"[$Timestamp] export-courses-snapshot.mjs exited with code $ExportExit" | Out-File -FilePath $LogFile -Append -Encoding utf8
