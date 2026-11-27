$ErrorActionPreference = 'Stop'
# The signed-in desktop launcher inherits this read-only local agent profile.
# The bridge binds to loopback only; no network access is added here.
if (-not $env:VITE_BACKEND) { $env:VITE_BACKEND = 'bridge' }
if (-not $env:JARVIS_FILE_ROOTS) { $env:JARVIS_FILE_ROOTS = Join-Path $env:USERPROFILE 'Desktop' }
if (-not $env:JARVIS_ALLOW_WRITES) { $env:JARVIS_ALLOW_WRITES = '0' }
if (-not $env:JARVIS_MCP_SERVERS) { $env:JARVIS_MCP_SERVERS = '__none__' }
$project = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$url = 'http://localhost:5173'

function Test-JarvisPort {
  $client = [System.Net.Sockets.TcpClient]::new()
  try {
    $pending = $client.BeginConnect('127.0.0.1', 5173, $null, $null)
    if (-not $pending.AsyncWaitHandle.WaitOne(350)) { return $false }
    $client.EndConnect($pending)
    return $true
  } catch {
    return $false
  } finally {
    $client.Dispose()
  }
}

if (-not (Test-JarvisPort)) {
  $node = (Get-Command node.exe -ErrorAction Stop).Source
  if (-not (Test-Path -LiteralPath (Join-Path $project 'node_modules\vite\bin\vite.js'))) {
    exit 0
  }
  $oldPort = $env:PORT
  $env:PORT = '5173'
  try {
    Start-Process -FilePath $node -ArgumentList 'scripts/start.mjs' -WorkingDirectory $project -WindowStyle Hidden
  } finally {
    $env:PORT = $oldPort
  }
  for ($attempt = 0; $attempt -lt 40; $attempt++) {
    Start-Sleep -Milliseconds 750
    if (Test-JarvisPort) { break }
  }
}

if (Test-JarvisPort) {
  Start-Process $url
}
