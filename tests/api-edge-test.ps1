# DINI M3AK — authorization / validation edge test
# Requires: backend running on 127.0.0.1:8000 and the seed database imported.
# Usage: powershell -ExecutionPolicy Bypass -File tests/api-edge-test.ps1
param([string]$BaseUrl = 'http://127.0.0.1:8000/api')

$ErrorActionPreference = 'Stop'
$base = $BaseUrl
$pass = 0
$fail = 0

function Check($name, $expected, $scriptblock) {
  try {
    $res = & $scriptblock
    $code = 200
    if ($res -is [int]) { $code = $res }
    if ($code -eq $expected) { $script:pass++; Write-Host "PASS  $name  (HTTP $code)" }
    else { $script:fail++; Write-Host "FAIL  $name  expected $expected got $code" }
  } catch {
    $code = 0
    if ($_.Exception.Response) { $code = [int]$_.Exception.Response.StatusCode }
    if ($code -eq $expected) { $script:pass++; Write-Host "PASS  $name  (HTTP $code)" }
    else {
      $msg = $_.Exception.Message
      if ($_.ErrorDetails.Message) { $msg = $_.ErrorDetails.Message }
      $script:fail++; Write-Host "FAIL  $name  expected $expected got $code :: $msg"
    }
  }
}

function Login($email, $pw) {
  $res = Invoke-RestMethod -Method Post -Uri "$base/auth/login" -ContentType 'application/json' -Body (@{ email = $email; password = $pw } | ConvertTo-Json)
  return $res.data.token
}

function Req($method, $token, $path, $body) {
  $params = @{ Method = $method; Uri = ($base + $path); UseBasicParsing = $true }
  if ($token) { $params.Headers = @{ Authorization = "Bearer $token" } }
  if ($null -ne $body) {
    $params.ContentType = 'application/json'
    $params.Body = ($body | ConvertTo-Json -Depth 5)
  }
  try {
    $resp = Invoke-WebRequest @params
    return [int]$resp.StatusCode
  } catch {
    if ($_.Exception.Response) { return [int]$_.Exception.Response.StatusCode }
    throw
  }
}

$super = Login 'superadmin@dinim3ak.ma' 'Admin@12345'
$admin = Login 'admin@uh2c.ma' 'Admin@12345'
$driver = Login 'conducteur@uh2c.ma' 'Conducteur@12345'
$member = Login 'passager@uh2c.ma' 'Passager@12345'

Write-Host '--- Authentication / authorization ---'
Check 'no token -> admin/users 401' 401 { Req 'Get' $null '/admin/users' }
Check 'member -> admin/users 403' 403 { Req 'Get' $member '/admin/users' }
Check 'driver -> admin/users 403' 403 { Req 'Get' $driver '/admin/users' }
Check 'admin -> superadmin 403' 403 { Req 'Get' $admin '/superadmin/dashboard' }
Check 'member -> superadmin 403' 403 { Req 'Get' $member '/superadmin/settings' }
Check 'admin -> super messages 403' 403 { Req 'Get' $admin '/superadmin/messages' }
$memberDash = Invoke-RestMethod -Uri "$base/driver/dashboard" -Headers @{ Authorization = "Bearer $member" }
if ($memberDash.data.is_driver -eq $false) {
  $pass++
  Write-Host 'PASS  member -> driver dashboard 200 CTA  (is_driver=false)'
} else {
  $fail++
  Write-Host 'FAIL  member -> driver dashboard expected is_driver=false'
}
Check 'driver -> driver dashboard 200' 200 { Req 'Get' $driver '/driver/dashboard' }

Write-Host '--- Institution isolation ---'
$users = Invoke-RestMethod -Uri "$base/admin/users?page=1&per_page=100" -Headers @{ Authorization = "Bearer $super" }
$other = @($users.data) | Where-Object { $_.institution_id -ne 1 } | Select-Object -First 1
if ($other) {
  Check ("admin cross-institution user $($other.id) blocked") 403 { Req 'Get' $admin "/admin/users/$($other.id)" }
} else {
  Write-Host 'SKIP  no other-institution user found'
}
# Superadmin may read all, but a regular admin's list must be limited to institution 1.
$adminUsers = Invoke-RestMethod -Uri "$base/admin/users?page=1&per_page=100" -Headers @{ Authorization = "Bearer $admin" }
$leak = @($adminUsers.data) | Where-Object { $_.institution_id -ne 1 }
if (@($leak).Count -eq 0) { $pass++; Write-Host 'PASS  admin list scoped to own institution' }
else { $fail++; Write-Host "FAIL  admin list leaked $(@($leak).Count) rows" }

Write-Host '--- Validation ---'
Check 'admin announcement missing title 422' 422 { Req 'Post' $admin '/admin/announcements' @{ titre = ''; message = 'Test'; audience = 'ALL' } }
Check 'admin announcement bad audience 422' 422 { Req 'Post' $admin '/admin/announcements' @{ titre = 'Titre test'; message = 'Message de test'; audience = 'NOPE' } }
Check 'super settings incomplete 422' 422 { Req 'Put' $super '/superadmin/settings' @{ platform_name = 'DINI M3AK' } }
Check 'super admin password mismatch 422' 422 { Req 'Post' $super '/superadmin/admins' @{ nom='Test'; prenom='Test'; email='test.admin@uh2c.ma'; password='Password1!'; password_confirmation='Other123!'; institution_id=1 } }
$reports = Invoke-RestMethod -Uri "$base/admin/reports?page=1&per_page=1&statut=OPEN" -Headers @{ Authorization = "Bearer $admin" }
$openReport = @($reports.data) | Select-Object -First 1
if ($openReport) {
  Check 'resolve report without decision 422' 422 { Req 'Patch' $admin "/admin/reports/$($openReport.id)" @{ statut = 'RESOLVED'; decision = '' } }
} else { Write-Host 'SKIP  no open report' }
$reviews = Invoke-RestMethod -Uri "$base/admin/reviews?page=1&per_page=1" -Headers @{ Authorization = "Bearer $admin" }
$firstReview = @($reviews.data) | Select-Object -First 1
if ($firstReview) {
  Check 'moderate review invalid status 422' 422 { Req 'Patch' $admin "/admin/reviews/$($firstReview.id)/moderate" @{ statut = 'WHAT' } }
} else { Write-Host 'SKIP  no review' }

Write-Host ''
Write-Host "RESULT: $pass passed, $fail failed"
if ($fail -gt 0) { exit 1 }
