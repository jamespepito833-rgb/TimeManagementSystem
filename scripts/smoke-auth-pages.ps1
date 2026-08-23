$ErrorActionPreference = 'Continue'
$base = 'http://localhost:5173'
$rand = Get-Random

function StatusOf($response) {
	if ($null -ne $response) { return [int]$response.StatusCode } else { return '?' }
}
function LocOf($ex) {
	try {
		$h = $ex.Exception.Response.Headers
		if ($null -ne $h -and $null -ne $h['Location']) { return " -> $($h['Location'])" }
	} catch {}
	return ''
}

# 1. anonymous protected page -> redirect
try {
	Invoke-WebRequest -Uri "$base/" -MaximumRedirection 0 -UseBasicParsing -ErrorAction Stop | Out-Null
	"anon / : RENDERED (BUG)"
} catch { "anon / -> HTTP $($_.Exception.Response.StatusCode.value__)$(LocOf $_)" }

# 2. anonymous login page renders
try {
	$p = Invoke-WebRequest -Uri "$base/login" -UseBasicParsing -ErrorAction Stop
	"anon /login -> HTTP $(StatusOf $p) OK"
} catch { "anon /login -> HTTP $($_.Exception.Response.StatusCode.value__)" }

# 3. register via API then load protected page with cookie
$s = New-Object Microsoft.PowerShell.Commands.WebRequestSession
Invoke-RestMethod -Uri "$base/api/auth/register" -Method Post `
	-Body (@{ email = "auth-ui-$rand@example.com"; username = "authui$rand"; password = 'password123' } | ConvertTo-Json) `
	-ContentType 'application/json' -WebSession $s | Out-Null
try {
	$p = Invoke-WebRequest -Uri "$base/" -WebSession $s -UseBasicParsing -ErrorAction Stop
	"authed / -> HTTP $(StatusOf $p), contains username: $($p.Content -match 'authui')"
} catch { "authed / -> HTTP $($_.Exception.Response.StatusCode.value__) (FAILED)" }

# 4. logged-in user visiting /login bounces back to /
try {
	Invoke-WebRequest -Uri "$base/login" -WebSession $s -MaximumRedirection 0 -UseBasicParsing -ErrorAction Stop | Out-Null
	"logged-in /login : RENDERED (BUG)"
} catch { "logged-in /login -> HTTP $($_.Exception.Response.StatusCode.value__)$(LocOf $_)" }

# 5. logout-all revokes session server-side
Invoke-RestMethod -Uri "$base/api/auth/logout-all" -Method Post -WebSession $s | Out-Null
try {
	Invoke-WebRequest -Uri "$base/" -WebSession $s -MaximumRedirection 0 -UseBasicParsing -ErrorAction Stop | Out-Null
	"after logout-all / : STILL AUTHENTICATED (BUG)"
} catch { "after logout-all / -> HTTP $($_.Exception.Response.StatusCode.value__)$(LocOf $_)" }

"DONE"
