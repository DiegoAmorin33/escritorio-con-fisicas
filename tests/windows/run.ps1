<#
.SYNOPSIS
  Starts the program on a real Windows and checks that it works. Made for GitHub Actions.
.DESCRIPTION
  It fills the desktop with test files, moves the mouse and closes the program, so it refuses to run
  on a personal computer unless -Force is given. It leaves screenshots, the log and a summary in
  the output folder. Ends with code 1 if a required check fails; the others are only warnings.
.EXAMPLE
  ./tests/windows/run.ps1
#>
# This file must keep its UTF-8 signature (BOM): without it, Windows PowerShell 5.1 garbles the accents.
[CmdletBinding()]
param([string] $Out = 'out-windows', [switch] $Force)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

if (-not $env:CI -and -not $Force) {
    throw 'This test writes on your desktop and takes the mouse. Use -Force if you really want to run it here.'
}

$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$exe = Join-Path $root 'app/bin/Release/net48/EscritorioFisico.exe'
$desktop = [Environment]::GetFolderPath('Desktop')
$logFile = Join-Path $env:LOCALAPPDATA 'EscritorioFisico/registro.txt'
$debugPort = 9333
$results = New-Object System.Collections.Generic.List[object]
New-Item -ItemType Directory -Path $Out -Force | Out-Null

Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -Namespace Test -Name Native -MemberDefinition @'
[DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr window, uint relation);
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
[DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr window);
[DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr window, out Rect rect);
[DllImport("user32.dll")] public static extern IntPtr GetTopWindow(IntPtr parent);
[DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr window, int x, int y, int width, int height, bool repaint);
[DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
[DllImport("user32.dll")] public static extern void mouse_event(uint flags, int x, int y, uint data, UIntPtr extra);
[DllImport("user32.dll")] public static extern void keybd_event(byte key, byte scan, uint flags, UIntPtr extra);
public struct Rect { public int Left, Top, Right, Bottom; }
'@

# ---------- Helpers ----------

function Add-Result([string] $Name, [bool] $IsOk, [string] $Detail, [switch] $Optional) {
    $state = if ($IsOk) { 'ok' } elseif ($Optional) { 'warning' } else { 'FAIL' }
    $results.Add([pscustomobject] @{ State = $state; Name = $Name; Detail = $Detail })
    Write-Host "[$state] $Name - $Detail"
}

# A check that breaks counts as not passed, and the following ones still run.
function Test-Optional([string] $Name, [scriptblock] $Check) {
    try {
        $answer = & $Check
        Add-Result $Name ([bool] $answer[0]) ([string] $answer[1]) -Optional
    }
    catch { Add-Result $Name $false $_.Exception.Message -Optional }
}

function Read-Log {
    if (Test-Path -LiteralPath $logFile) { Get-Content -LiteralPath $logFile -Encoding UTF8 -Raw } else { '' }
}

function Save-Screenshot([string] $Name) {
    try {
        $area = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
        $image = New-Object System.Drawing.Bitmap $area.Width, $area.Height
        $graphics = [System.Drawing.Graphics]::FromImage($image)
        $graphics.CopyFromScreen($area.Location, [System.Drawing.Point]::Empty, $area.Size)
        $image.Save((Join-Path (Resolve-Path $Out) "$Name.png"))
        $graphics.Dispose()
        $image.Dispose()
    }
    catch { Write-Host "No screenshot ($Name): $($_.Exception.Message)" }
}

# Visible windows, from the front to the back.
function Get-WindowOrder {
    $window = [Test.Native]::GetTopWindow([IntPtr]::Zero)
    while ($window -ne [IntPtr]::Zero) {
        if ([Test.Native]::IsWindowVisible($window)) { $window }
        $window = [Test.Native]::GetWindow($window, 2)
    }
}

function Get-Area([IntPtr] $Window) {
    $rect = New-Object Test.Native+Rect
    [void] [Test.Native]::GetWindowRect($Window, [ref] $rect)
    $rect
}

# The largest visible window of the program is the desktop itself.
function Find-DesktopWindow {
    $ids = @(Get-Process EscritorioFisico -ErrorAction SilentlyContinue | ForEach-Object { $_.Id })
    $best = [IntPtr]::Zero
    $bestSize = 0
    foreach ($window in Get-WindowOrder) {
        $owner = [uint32] 0
        [void] [Test.Native]::GetWindowThreadProcessId($window, [ref] $owner)
        if ($ids -notcontains [int] $owner) { continue }
        $rect = Get-Area $window
        $size = ($rect.Right - $rect.Left) * ($rect.Bottom - $rect.Top)
        if ($size -gt $bestSize) { $best = $window; $bestSize = $size }
    }
    $best
}

function Test-IsBehind([IntPtr] $Back, [IntPtr] $Front) {
    $order = @(Get-WindowOrder)
    $frontPlace = [Array]::IndexOf($order, $Front)
    $frontPlace -ge 0 -and [Array]::IndexOf($order, $Back) -gt $frontPlace
}

function Install-WebView {
    $client = 'Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
    $keys = "HKLM:\SOFTWARE\WOW6432Node\$client", "HKLM:\SOFTWARE\$client", "HKCU:\Software\$client"
    if ($keys | Where-Object { Test-Path $_ }) { return }
    Write-Host 'WebView2 is missing: installing it from Microsoft.'
    $installer = Join-Path $env:TEMP 'webview2-setup.exe'
    Invoke-WebRequest 'https://go.microsoft.com/fwlink/p/?LinkId=2124703' -OutFile $installer
    Start-Process $installer '/silent /install' -Wait
}

# ---------- Preparing the desktop ----------

Install-WebView
foreach ($name in @('Drag me') + (1..11 | ForEach-Object { "Note $_" })) {
    Set-Content -LiteralPath (Join-Path $desktop "$name.txt") 'Test file'
}
$content = Join-Path $env:TEMP 'archive-content'
New-Item -ItemType Directory -Path $content -Force | Out-Null
Set-Content -LiteralPath (Join-Path $content 'inside.txt') 'Came out of the archive'
Compress-Archive -Path "$content/*" -DestinationPath (Join-Path $desktop 'plain zip.zip') -Force
if (Get-Command 7z -ErrorAction SilentlyContinue) {
    & 7z a (Join-Path $desktop 'plain 7z.7z') "$content/*" | Out-Null
    & 7z a -psecret -mhe=off (Join-Path $desktop 'locked 7z.7z') "$content/*" | Out-Null
}

# ---------- Starting ----------

$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = "--remote-debugging-port=$debugPort"
(New-Object -ComObject Shell.Application).MinimizeAll()
$watch = [System.Diagnostics.Stopwatch]::StartNew()
Start-Process $exe
while ((Read-Log) -notmatch 'en marcha' -and $watch.Elapsed.TotalSeconds -lt 180) { Start-Sleep -Milliseconds 500 }
$log = Read-Log
$hasStarted = $log -match 'en marcha'
Add-Result 'The program starts' $hasStarted "$([Math]::Round($watch.Elapsed.TotalSeconds)) seconds"
Add-Result 'It starts at the first attempt' ($log -notmatch '--- forma [1-9]') 'without trying a simpler mode' -Optional
Add-Result 'The page reports no errors' ($log -notmatch 'error en la página') 'nothing in the log'
Start-Sleep -Seconds 5
Save-Screenshot '1-started'

if ($hasStarted) {
    # ---------- The page ----------

    $lines = @(& node (Join-Path $PSScriptRoot 'page-check.mjs') $debugPort 12)
    if ($LASTEXITCODE -ne 0) { Add-Result 'The page can be checked' $false 'page-check.mjs ended with an error; see above' }
    foreach ($line in $lines) {
        $parts = "$line".Split('|', 3)
        if ($parts.Count -eq 3) { Add-Result $parts[1] ($parts[0] -eq 'ok') $parts[2] }
    }
    Start-Sleep -Seconds 8
    Save-Screenshot '2-after-the-page-checks'
    Add-Result 'A .zip is extracted' (Test-Path (Join-Path $desktop 'plain zip/inside.txt')) 'its file is on the desktop'
    Add-Result 'A .7z is extracted' (Test-Path (Join-Path $desktop 'plain 7z/inside.txt')) 'needs the tar.exe of a recent Windows' -Optional
    Add-Result 'A .7z with password leaves nothing behind' (-not (Test-Path (Join-Path $desktop 'locked 7z'))) 'no folder was created' -Optional

    # ---------- Windows ----------

    $ours = Find-DesktopWindow
    Test-Optional 'It fills the screen except the taskbar' {
        $rect = Get-Area $ours
        $area = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
        $isFull = $rect.Left -eq $area.Left -and $rect.Top -eq $area.Top -and
            $rect.Right -eq $area.Right -and $rect.Bottom -eq $area.Bottom
        $isFull, "window $($rect.Right - $rect.Left)x$($rect.Bottom - $rect.Top), free area $($area.Width)x$($area.Height)"
    }
    Test-Optional 'It stays behind when clicked' {
        $other = Start-Process notepad -PassThru
        Start-Sleep -Seconds 4
        $other.Refresh()
        $front = $other.MainWindowHandle
        [void] [Test.Native]::MoveWindow($front, 100, 100, 400, 300, $true)
        $rect = Get-Area $ours
        [void] [Test.Native]::SetCursorPos([int] (($rect.Left + $rect.Right) / 2 + 150), 200)
        [Test.Native]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero)
        [Test.Native]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero)
        Start-Sleep -Seconds 2
        $isBehind = Test-IsBehind $ours $front
        Save-Screenshot '3-clicked-behind-a-window'
        $other | Stop-Process -ErrorAction SilentlyContinue
        $isBehind, 'another window was still in front'
    }
    Test-Optional 'Windows+D keeps our desktop in sight' {
        foreach ($step in @(@(0x5B, 0), @(0x44, 0), @(0x44, 2), @(0x5B, 2))) {
            [Test.Native]::keybd_event($step[0], 0, $step[1], [UIntPtr]::Zero)
        }
        Start-Sleep -Seconds 3
        Save-Screenshot '4-windows-d'
        $progman = @(Get-Process explorer -ErrorAction Stop).Count
        [Test.Native]::IsWindowVisible($ours), "explorer processes: $progman; see the screenshot"
    }

    Test-Optional 'It uses little processor at rest' {
        Start-Sleep -Seconds 5
        $read = {
            (Get-Process EscritorioFisico, msedgewebview2 -ErrorAction SilentlyContinue |
                ForEach-Object { $_.TotalProcessorTime.TotalSeconds } | Measure-Object -Sum).Sum
        }
        $before = & $read
        Start-Sleep -Seconds 20
        $percent = ((& $read) - $before) / 20 / [Environment]::ProcessorCount * 100
        ($percent -lt 3), ('{0:0.00} % of the whole machine, on a virtual machine without graphics card' -f $percent)
    }

    # ---------- Closing ----------

    Get-Process EscritorioFisico -ErrorAction SilentlyContinue | Stop-Process -Force
    Start-Sleep -Seconds 3
    Save-Screenshot '5-closed'
}

# ---------- Summary ----------

if (Test-Path -LiteralPath $logFile) { Copy-Item -LiteralPath $logFile -Destination (Join-Path $Out 'log.txt') }
$summary = @('## The program on a real Windows', '', '| Result | Check | Detail |', '| --- | --- | --- |')
$summary += $results | ForEach-Object { "| $($_.State) | $($_.Name) | $($_.Detail) |" }
$summary | Set-Content -LiteralPath (Join-Path $Out 'summary.md') -Encoding UTF8
if ($env:GITHUB_STEP_SUMMARY) { $summary | Add-Content -LiteralPath $env:GITHUB_STEP_SUMMARY -Encoding UTF8 }
if ($results | Where-Object { $_.State -eq 'FAIL' }) { exit 1 }
exit 0
