# Shows idempotency and rate limiting on the local gateway.
# It signs up its own made-up shop and never prints a password or key secret.
param([string]$Gateway = 'http://localhost:8080')
$ErrorActionPreference = 'Stop'

function Send-Json($Method, $Path, $Headers, $Body) {
    $request = @{ Method = $Method; Uri = "$Gateway$Path"; Headers = $Headers; ContentType = 'application/json' }
    if ($Body) { $request.Body = ($Body | ConvertTo-Json -Depth 5) }
    Invoke-RestMethod @request
}

# A new shop signs up, logs in and creates an API key
$email = "shop-$([guid]::NewGuid().ToString('N').Substring(0, 8))@example.com"
$password = [guid]::NewGuid().ToString('N')
$null = Send-Json POST '/v1/auth/signup' @{} @{ name = 'Demo Shop'; email = $email; password = $password }
$token = (Send-Json POST '/v1/auth/login' @{} @{ email = $email; password = $password }).accessToken
$key = Send-Json POST '/v1/merchants/api-keys' @{ Authorization = "Bearer $token" } @{ environment = 'TEST' }
$basic = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes("$($key.keyId):$($key.keySecret)"))
$shop = @{ Authorization = "Basic $basic" }
Write-Host "New shop: $email"

Write-Host "`n1. IDEMPOTENCY: the shop sends the same payment twice" -ForegroundColor Cyan
$order = Send-Json POST '/v1/orders' $shop @{ amount = @{ amountUnits = 125000; currency = 'INR' }; receipt = "demo-$([guid]::NewGuid())" }
$pay = @{ orderId = $order.id; method = 'UPI'; methodDetails = @{ vpa = 'demo@okaxis' } }
$once = $shop + @{ 'X-Idempotency-Key' = [guid]::NewGuid().ToString() }
$first = Send-Json POST '/v1/payments' $once $pay
$second = Send-Json POST '/v1/payments' $once $pay
Write-Host "   First request : payment $($first.id)"
Write-Host "   Second request: payment $($second.id)"
if ($first.id -eq $second.id) { Write-Host '   SAME payment. The customer is charged once.' -ForegroundColor Green }
else { Write-Host '   DIFFERENT payments. Idempotency did not work.' -ForegroundColor Red }

Write-Host "`n2. RATE LIMITING: the shop sends requests as fast as it can" -ForegroundColor Cyan
$allowed = 0; $blocked = $null; $limit = '?'
while ($allowed -lt 2000 -and -not $blocked) {
    try {
        $reply = Invoke-WebRequest "$Gateway/v1/merchants/api-keys" -Headers $shop -UseBasicParsing
        $limit = $reply.Headers['X-RateLimit-Limit']
        $allowed++
    } catch {
        if (-not $_.Exception.Response) { throw }
        $blocked = $_.Exception.Response
    }
}
Write-Host "   Limit for this API key: $limit requests a minute"
Write-Host "   Allowed: $allowed requests in this loop"
if ($blocked -and [int]$blocked.StatusCode -eq 429) {
    Write-Host "   Then BLOCKED with 429 Too Many Requests. Try again in $($blocked.Headers['Retry-After']) seconds." -ForegroundColor Green
} elseif ($blocked) { Write-Host "   Stopped by an unexpected answer: $([int]$blocked.StatusCode)" -ForegroundColor Red }
else { Write-Host '   Never blocked.' -ForegroundColor Red }
