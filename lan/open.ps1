param([string]$Room)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
function Find-ArenaRooms {
    $socket = New-Object System.Net.Sockets.UdpClient(0)
    try {
        $socket.EnableBroadcast = $true
        $socket.Client.ReceiveTimeout = 350
        $msg = [Text.Encoding]::ASCII.GetBytes('BLOCK-RUSH-DEMO?')
        $from = New-Object Net.IPEndPoint([Net.IPAddress]::Any,0)
        $found = @()
        for($i=0;$i -lt 3;$i++) {
            [void]$socket.Send($msg,$msg.Length,'255.255.255.255',28721)
            $watch=[Diagnostics.Stopwatch]::StartNew()
            while($watch.ElapsedMilliseconds -lt 450) {
                try { $answer=$socket.Receive([ref]$from) } catch { break }
                if ($from.Port -eq 28721 -and [Text.Encoding]::ASCII.GetString($answer) -eq 'BLOCK-RUSH-DEMO!') {
                    $found += $from.Address.IPAddressToString
                }
            }
        }
        $found | Sort-Object -Unique
    } finally { $socket.Close() }
}
if (!$Room) {
    Write-Host 'BLOCK RUSH 2.0  |  Looking for LAN rooms...'
    $rooms = @()
    try { $rooms = @(Find-ArenaRooms) } catch { Write-Host 'Discovery unavailable.' }
    if ($rooms.Count -eq 1) { $ip=$rooms[0] }
    else {
        if ($rooms.Count -gt 1) { Write-Host ($rooms -join '   ') }
        $ip=(Read-Host 'Enter host LAN IPv4 address').Trim()
    }
    $addr=$null
    if ($ip -notmatch '^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|127\.)[0-9.]+$' -or ![Net.IPAddress]::TryParse($ip,[ref]$addr)) { throw 'Invalid LAN IPv4 address' }
    $Room="http://$($addr.IPAddressToString):28721/"
}
$paths=@(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
)
$browser=$paths | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (!$browser) { throw 'Please install Edge or Chrome.' }
$profile=Join-Path $env:LOCALAPPDATA 'BlockRushDemo\WebGL'
$flags=@('--use-angle=d3d11','--force-high-performance-gpu','--enable-gpu','--no-first-run','--no-default-browser-check','--start-maximized',"--user-data-dir=`"$profile`"")
try {
    Add-Type -Path (Join-Path $PSScriptRoot 'Adapter.cs')
    $gpu = [ArenaGPU]::List() | Sort-Object @{Expression={ $_.Dedicated.ToUInt64() };Descending=$true} | Select-Object -First 1
    if ($gpu) {
        Write-Host "Requesting GPU: $($gpu.Name)"
        $flags += "--use-adapter-luid=$($gpu.Id)"
    }
} catch { Write-Warning 'DXGI unavailable. Using high performance GPU preference.' }
if ($env:ARENA_LAUNCH_TEST -eq '1') { Write-Output $flags; Write-Output $Room; exit 0 }
$flags+="--app=$Room"
Start-Process -FilePath $browser -ArgumentList $flags
