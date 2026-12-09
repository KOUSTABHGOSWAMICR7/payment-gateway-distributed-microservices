# Runs full.jmx against the kind cluster (gateway on localhost:8080) and builds the HTML report.
# Usage:  .\run-loadtest.ps1                      (100 threads, 10 s ramp-up, 60 s)
#         .\run-loadtest.ps1 -Threads 50 -Duration 120
param(
    [string]$JMeterHome = "C:\Users\koust\Downloads\apache-jmeter-5.6.3\apache-jmeter-5.6.3",
    [string]$BaseUrl    = "http://localhost:8080",
    [string]$Email      = "loadtest@example.com",
    [string]$Password   = "LoadTest123!",
    [int]$Threads  = 100,
    [int]$RampUp   = 10,
    [int]$Duration = 60,
    [int]$NumKeys  = 50,
    [int]$Loops    = 100
)

$ErrorActionPreference = "Stop"
$here = $PSScriptRoot
Set-Location $here   # the plan's Groovy step writes api_keys.csv relative to the working directory

# 1. Fresh JWT (tokens expire after 100 minutes)
$body  = @{ email = $Email; password = $Password } | ConvertTo-Json
$login = Invoke-RestMethod -Method Post -Uri "$BaseUrl/v1/auth/login" -ContentType "application/json" -Body $body
Write-Host "Logged in as $Email"

# 2. New output locations for each run (JMeter's -o requires an empty folder)
$stamp     = Get-Date -Format "yyyyMMdd-HHmmss"
$runDir    = Join-Path $here "runs\$stamp"
$resultJtl = Join-Path $runDir "results.jtl"
$reportDir = Join-Path $runDir "report"
$logFile   = Join-Path $runDir "jmeter.log"
New-Item -ItemType Directory -Force $runDir | Out-Null

# 3. Run in non-GUI mode and generate the dashboard
& "$JMeterHome\bin\jmeter.bat" -n `
    -t (Join-Path $here "full.jmx") `
    -JaccessToken="$($login.accessToken)" `
    -JapiKeysFile="$(Join-Path $here 'api_keys.csv')" `
    "-JnumKeys=$NumKeys" "-Jthreads=$Threads" "-JrampUp=$RampUp" "-Jduration=$Duration" "-Jloops=$Loops" `
    -l $resultJtl -j $logFile -e -o $reportDir

Write-Host ""
Write-Host "Report: $reportDir\index.html"
Start-Process (Join-Path $reportDir "index.html")
