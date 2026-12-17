# DINI M3AK — read-only API smoke test
# Requires: backend running on 127.0.0.1:8000 and the seed database imported.
# Usage: powershell -ExecutionPolicy Bypass -File tests/api-smoke.ps1
param([string]$BaseUrl = 'http://127.0.0.1:8000/api')

$ErrorActionPreference = 'Stop'
$base = $BaseUrl
$pass = 0
$fail = 0
$skip = 0

function Report($name, $ok, $detail) {
  if ($ok) { $script:pass++; Write-Host ("PASS  " + $name + "  " + $detail) }
  else { $script:fail++; Write-Host ("FAIL  " + $name + "  " + $detail) }
}

function Login($email, $pw) {
  $res = Invoke-RestMethod -Method Post -Uri "$base/auth/login" -ContentType 'application/json' -Body (@{ email = $email; password = $pw } | ConvertTo-Json)
  return $res.data.token
}

function GetApi($name, $token, $path) {
  try {
    $headers = @{}
    if ($token) { $headers.Authorization = "Bearer $token" }
    $res = Invoke-RestMethod -Method Get -Uri ($base + $path) -Headers $headers
    $kind = if ($res.data -is [array]) { "array(" + $res.data.Count + ")" } elseif ($null -eq $res.data) { 'null' } else { 'object' }
    Report $name $res.success $kind
    return $res
  } catch {
    $msg = $_.Exception.Message
    if ($_.ErrorDetails.Message) { $msg = $_.ErrorDetails.Message }
    Report $name $false $msg
    return $null
  }
}

Write-Host '--- Public ---'
$settings = GetApi 'public /settings' $null '/public/settings'
GetApi 'public /stats' $null '/public/stats' | Out-Null
GetApi 'public /institutions' $null '/public/institutions' | Out-Null
GetApi 'public /routes' $null '/public/routes' | Out-Null
$publicTrips = GetApi 'public /trips' $null '/public/trips?page=1&per_page=5'
$firstTrip = @($publicTrips.data) | Select-Object -First 1
if ($firstTrip) { GetApi "public /trips/$($firstTrip.id)" $null "/public/trips/$($firstTrip.id)" | Out-Null }

$roles = @{}
foreach ($cred in @(
  @('superadmin', 'superadmin@dinim3ak.ma', 'Admin@12345'),
  @('admin', 'admin@uh2c.ma', 'Admin@12345'),
  @('driver', 'conducteur@uh2c.ma', 'Conducteur@12345'),
  @('member', 'passager@uh2c.ma', 'Passager@12345')
)) {
  try {
    $tok = Login $cred[1] $cred[2]
    $roles[$cred[0]] = $tok
    Report ("login " + $cred[0]) ($tok -ne $null) "token length $(($tok).Length)"
  } catch {
    $msg = $_.Exception.Message
    if ($_.ErrorDetails.Message) { $msg = $_.ErrorDetails.Message }
    Report ("login " + $cred[0]) $false $msg
  }
}

if ($roles['superadmin']) {
  $s = $roles['superadmin']
  GetApi 'super /auth/me' $s '/auth/me' | Out-Null
  GetApi 'super /dashboard' $s '/superadmin/dashboard' | Out-Null
  GetApi 'super /institutions' $s '/superadmin/institutions' | Out-Null
  GetApi 'super /institutions/1' $s '/superadmin/institutions/1' | Out-Null
  GetApi 'super /admins' $s '/superadmin/admins' | Out-Null
  GetApi 'super /settings' $s '/superadmin/settings' | Out-Null
  $msgs = GetApi 'super /messages' $s '/superadmin/messages?statut=ALL&page=1&per_page=5'
  GetApi 'super /messages?q' $s '/superadmin/messages?statut=NEW&q=a&page=1&per_page=5' | Out-Null
  GetApi 'super audit via /admin/audit' $s '/admin/audit?page=1&per_page=5' | Out-Null
  GetApi 'super /admin/members scoped' $s '/admin/users?page=1&per_page=5&institution_id=1' | Out-Null
  GetApi 'super /admin/drivers scoped' $s '/admin/drivers?institution_id=1' | Out-Null
  GetApi 'super /admin/vehicles scoped' $s '/admin/vehicles?institution_id=1' | Out-Null
  GetApi 'super /admin/trips scoped' $s '/admin/trips?page=1&per_page=5&institution_id=1' | Out-Null
  GetApi 'super /admin/reservations scoped' $s '/admin/reservations?page=1&per_page=5&institution_id=1' | Out-Null
  GetApi 'super /admin/reports scoped' $s '/admin/reports?page=1&per_page=5&institution_id=1' | Out-Null
  GetApi 'super /admin/reviews scoped' $s '/admin/reviews?page=1&per_page=5&institution_id=1' | Out-Null
  GetApi 'super /admin/institution scoped' $s '/admin/institution?institution_id=1' | Out-Null

  # Optional: message status round-trip only when at least one contact message exists.
  if ($msgs -and @($msgs.data).Count -gt 0) {
    $m = @($msgs.data)[0]
    $orig = $m.statut
    try {
      $next = if ($orig -eq 'READ') { 'NEW' } else { 'READ' }
      $r = Invoke-RestMethod -Method Patch -Uri "$base/superadmin/messages/$($m.id)" -Headers @{ Authorization = "Bearer $s" } -ContentType 'application/json' -Body (@{ statut = $next } | ConvertTo-Json)
      Report 'super PATCH message status' $r.success "id=$($m.id) $orig->$next"
      $r2 = Invoke-RestMethod -Method Patch -Uri "$base/superadmin/messages/$($m.id)" -Headers @{ Authorization = "Bearer $s" } -ContentType 'application/json' -Body (@{ statut = $orig } | ConvertTo-Json)
      Report 'super PATCH message revert' $r2.success "$next->$orig"
    } catch {
      Report 'super PATCH message status' $false $_.Exception.Message
    }
  } else {
    $script:skip++
    Write-Host 'SKIP  super PATCH message status  (no contact messages in database)'
  }
}

if ($roles['admin']) {
  $a = $roles['admin']
  GetApi 'admin /dashboard' $a '/admin/dashboard' | Out-Null
  GetApi 'admin /users' $a '/admin/users?page=1&per_page=5' | Out-Null
  GetApi 'admin /drivers' $a '/admin/drivers' | Out-Null
  GetApi 'admin /vehicles' $a '/admin/vehicles' | Out-Null
  GetApi 'admin /trips' $a '/admin/trips?page=1&per_page=5' | Out-Null
  GetApi 'admin /reservations' $a '/admin/reservations?page=1&per_page=5' | Out-Null
  GetApi 'admin /reports' $a '/admin/reports?page=1&per_page=5' | Out-Null
  GetApi 'admin /reviews' $a '/admin/reviews?page=1&per_page=5' | Out-Null
  GetApi 'admin /audit' $a '/admin/audit?page=1&per_page=5' | Out-Null
  GetApi 'admin /institution' $a '/admin/institution' | Out-Null
}

if ($roles['driver']) {
  $d = $roles['driver']
  GetApi 'driver /dashboard' $d '/driver/dashboard' | Out-Null
  GetApi 'driver /trips' $d '/driver/trips' | Out-Null
  GetApi 'driver /requests' $d '/driver/requests' | Out-Null
  GetApi 'driver /reviews' $d '/driver/reviews' | Out-Null
  GetApi 'driver /vehicles' $d '/vehicles' | Out-Null
  GetApi 'driver /profile' $d '/profile' | Out-Null
  GetApi 'driver /notifications' $d '/notifications?page=1&per_page=5' | Out-Null
}

if ($roles['member']) {
  $m = $roles['member']
  GetApi 'member /trips' $m '/trips?page=1&per_page=5' | Out-Null
  GetApi 'member /reservations' $m '/reservations?page=1&per_page=5' | Out-Null
  GetApi 'member /reservations/to-review' $m '/reservations/to-review' | Out-Null
  GetApi 'member /notifications' $m '/notifications?page=1&per_page=5' | Out-Null
  GetApi 'member /profile' $m '/profile' | Out-Null
  GetApi 'member /profile/reports' $m '/profile/reports' | Out-Null
}

Write-Host ''
Write-Host "RESULT: $pass passed, $fail failed, $skip skipped"
if ($fail -gt 0) { exit 1 }
