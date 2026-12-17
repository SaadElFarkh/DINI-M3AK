# DINI M3AK — security probes (SQL injection + upload validation)
# Requires: backend running on 127.0.0.1:8000 and the seed database imported.
# Usage: powershell -ExecutionPolicy Bypass -File tests/api-security-test.ps1
param([string]$BaseUrl = 'http://127.0.0.1:8000/api')

$ErrorActionPreference = 'Stop'
$base = $BaseUrl
$pass = 0
$fail = 0

function Report($name, $ok, $detail) {
  if ($ok) { $script:pass++; Write-Host ("PASS  " + $name + "  " + $detail) }
  else { $script:fail++; Write-Host ("FAIL  " + $name + "  " + $detail) }
}

function Code($scriptblock) {
  try { & $scriptblock; return 200 }
  catch {
    if ($_.Exception.Response) { return [int]$_.Exception.Response.StatusCode }
    return 0
  }
}

Write-Host '--- SQL injection probes (expect rejection, no 500) ---'
$sqliLogin = Code {
  Invoke-WebRequest -Method Post -Uri "$base/auth/login" -ContentType 'application/json' -Body '{"email":"'' OR 1=1 --","password":"x"}' -UseBasicParsing
}
Report 'login email injection rejected' ($sqliLogin -eq 422) "HTTP $sqliLogin"

$sqliSearch = Code {
  Invoke-WebRequest -Uri "$base/public/trips?depart=%27%20OR%20%271%27%3D%271&destination=x" -UseBasicParsing
}
Report 'public trip search injection safe' ($sqliSearch -eq 200) "HTTP $sqliSearch"

$sqliId = Code {
  Invoke-WebRequest -Uri "$base/public/trips/1%20OR%201=1" -UseBasicParsing
}
Report 'trip id injection rejected' ($sqliId -eq 404) "HTTP $sqliId"

Write-Host ''
Write-Host '--- Upload validation (expect 422 for a text file) ---'
$login = Invoke-RestMethod -Method Post -Uri "$base/auth/login" -ContentType 'application/json' -Body (@{ email = 'conducteur@uh2c.ma'; password = 'Conducteur@12345' } | ConvertTo-Json)
$token = $login.data.token
$vehicles = Invoke-RestMethod -Uri "$base/vehicles" -Headers @{ Authorization = "Bearer $token" }
$vid = @($vehicles.data)[0].id
if (-not $vid) {
  Write-Host 'SKIP  no driver vehicle available'
} else {
  $tmp = Join-Path $env:TEMP ('dini-not-an-image-' + [guid]::NewGuid().ToString('N') + '.txt')
  Set-Content -Path $tmp -Value 'this is not an image' -Encoding ASCII
  $code = & curl.exe -s -o "$tmp.out" -w "%{http_code}" -X POST "$base/vehicles/$vid/photo" -H "Authorization: Bearer $token" -F "photo=@$tmp;type=text/plain"
  $body = if (Test-Path "$tmp.out") { Get-Content "$tmp.out" -Raw } else { '' }
  Report 'text file rejected as image' ($code -eq '422' -and $body -match 'FILE_TYPE') "HTTP $code"
  if ($body) { Write-Host ("  response: " + $body) }
  Remove-Item "$tmp.out", $tmp -Force -ErrorAction SilentlyContinue
}

Write-Host ''
Write-Host "RESULT: $pass passed, $fail failed"
if ($fail -gt 0) { exit 1 }
