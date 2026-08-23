$ErrorActionPreference = 'Stop'
$base = 'http://localhost:5173'
$s = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$rand = Get-Random

function Post($path, $body, $sess) {
	Invoke-RestMethod -Uri "$base$path" -Method Post -Body ($body | ConvertTo-Json) -ContentType 'application/json' -WebSession $sess
}
function GetReq($path, $sess) { Invoke-RestMethod -Uri "$base$path" -WebSession $sess }

# 1. Register + auto-login
$user = Post '/api/auth/register' @{ email = "api-test-$rand@example.com"; username = "apitest$rand"; password = 'password123'; timezone = 'Europe/Berlin' } $s
"user registered: $($user.user.username) ($($user.user.timezone))"

# 2. Session persists
$me = GetReq '/api/auth/me' $s
"me: $($me.user.email)"

# 3. Unauthenticated request blocked
try {
	Invoke-RestMethod -Uri "$base/api/projects" -ErrorAction Stop | Out-Null
	"unauthenticated projects list: NOT BLOCKED (BUG)"
} catch {
	"unauthenticated projects list -> HTTP $($_.Exception.Response.StatusCode.value__) OK"
}

# 4. Project + task
$proj = Post '/api/projects' @{ name = 'API Smoke Project'; color = '#3366ff' } $s
$task = Post '/api/tasks' @{ projectId = $proj.project._id; title = 'API Smoke Task'; priority = 'high' } $s
"project + task created"

# 5. Timer lifecycle
$start = Post '/api/timer/start' @{ taskId = $task.task._id } $s
"timer start: $($start.session.status)"
Start-Sleep -Milliseconds 1200
$pause = Post '/api/timer/pause' @{} $s
"timer pause: $($pause.session.status), elapsedMs=$($pause.session.elapsedMs)"
Start-Sleep -Milliseconds 300
$resume = Post '/api/timer/resume' @{} $s
"timer resume: $($resume.session.status), segments=$($resume.session.segments.Count)"
Start-Sleep -Milliseconds 400
$stop = Post '/api/timer/stop' @{} $s
"timer stop: $($stop.session.status), totalMs=$($stop.session.elapsedMs)"
$idle = GetReq '/api/timer' $s
"idle timer after stop: $($null -eq $idle.session)"

# 6. Task rollup
$taskAfter = GetReq "/api/tasks/$($task.task._id)" $s
"task.timeSpentMs == stopped total: $($taskAfter.task.timeSpentMs -eq $stop.session.elapsedMs)"

# 7. Reports
$from = (Get-Date).AddDays(-1).ToUniversalTime().ToString('o')
$to = (Get-Date).AddDays(1).ToUniversalTime().ToString('o')
$summary = GetReq "/api/reports/summary?from=$([uri]::EscapeDataString($from))&to=$([uri]::EscapeDataString($to))" $s
"summary totals.totalMs matches: $($summary.totals.totalMs -eq $stop.session.elapsedMs)"
$timeline = GetReq "/api/reports/timeline?from=$([uri]::EscapeDataString($from))&to=$([uri]::EscapeDataString($to))&bucket=day" $s
"timeline points: $($timeline.timeline.Count) -> $($timeline.timeline[0].periodStart) = $($timeline.timeline[0].totalMs)ms"

# 8. Status change updates project counters
$done = Invoke-RestMethod -Uri "$base/api/tasks/$($task.task._id)" -Method Patch -Body (@{ status = 'done' } | ConvertTo-Json) -ContentType 'application/json' -WebSession $s
$projAfter = GetReq "/api/projects/$($proj.project._id)" $s
"task done; project completed counter: $($projAfter.project.taskCounts.completed) (expect 1)"

# 9. Project delete guard while tasks exist
try {
	Invoke-RestMethod -Uri "$base/api/projects/$($proj.project._id)" -Method Delete -WebSession $s -ErrorAction Stop | Out-Null
	"project delete with tasks: NOT BLOCKED (BUG)"
} catch {
	"project delete with tasks -> HTTP $($_.Exception.Response.StatusCode.value__) OK"
}

# 10. Cleanup + logout
Invoke-RestMethod -Uri "$base/api/tasks/$($task.task._id)" -Method Delete -WebSession $s | Out-Null
Invoke-RestMethod -Uri "$base/api/projects/$($proj.project._id)" -Method Delete -WebSession $s | Out-Null
Post '/api/auth/logout' @{} $s | Out-Null
try {
	GetReq '/api/auth/me' $s | Out-Null
	"after logout me: STILL AUTHENTICATED (BUG)"
} catch {
	"after logout me -> HTTP $($_.Exception.Response.StatusCode.value__) OK"
}

"ALL API CHECKS DONE"
