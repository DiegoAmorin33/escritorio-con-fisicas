<#
.SYNOPSIS
  Measures how much processor, memory and graphics card the program uses in four situations.
.DESCRIPTION
  Open the program first. The script guides you through each situation, takes a sample every two
  seconds and leaves a Markdown table in docs/performance-results.md (or next to the script, if there
  is no docs folder). It replaces the results of the previous run.

  It only reads: it changes nothing in Windows or in the program, uses no network and needs no
  administrator. The results have no user name, computer name or paths.

  Processor and memory are defined as in the meter of the program (app/Usage), so both should agree.
.PARAMETER Seconds
  How long each situation is measured.
.PARAMETER Icons
  How many icons are on the desktop. If missing, the script asks.
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File tools\measure.ps1
#>
# This file must keep its UTF-8 signature (BOM): without it, Windows PowerShell 5.1 garbles the accents.
[CmdletBinding()]
param(
    [ValidateRange(10, 3600)] [int] $Seconds = 60,
    [ValidateRange(0, 10000)] [int] $Icons = 0
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$SampleSeconds = 2
$SamplesPerProcessList = 5 # Asking Windows for the process tree is slow, and it changes little
$Invariant = [System.Globalization.CultureInfo]::InvariantCulture
$HostName = 'EscritorioFisico.exe'
$BrowserName = 'msedgewebview2.exe'
$GpuClass = 'Win32_PerfRawData_GPUPerformanceCounters_GPUEngine'
$BusyTimeCounter = 542180608 # PERF_100NSEC_TIMER: busy time, in units of 100 ns

$isSpanish = (Get-UICulture).TwoLetterISOLanguageName -eq 'es'

function Select-Text([string] $English, [string] $Spanish) {
    if ($isSpanish) { $Spanish } else { $English }
}

function Format-Number([double] $Value, [string] $Format) {
    $Value.ToString($Format, $Invariant)
}

function Invoke-Beep([int] $Frequency) {
    try { [Console]::Beep($Frequency, 400) } catch { Write-Verbose 'No sound available.' }
}

# ---------- Processes ----------

# The program and its browser processes. Going down from parent to child stops at any other name:
# whatever the user opens from the desktop is also a child of the program, and must not count.
function Find-ProgramProcessIds {
    $all = @(Get-CimInstance -ClassName Win32_Process -Verbose:$false `
            -Filter "Name = '$HostName' OR Name = '$BrowserName'" `
            -Property ProcessId, ParentProcessId, Name, CreationDate, CommandLine)
    $found = @{}
    $queue = New-Object System.Collections.Queue
    foreach ($process in $all) {
        # The browser is also told the name of its program, in case the parent has already ended
        $isOurBrowser = $process.Name -eq $BrowserName -and
            "$($process.CommandLine)" -like "*--webview-exe-name=$HostName*"
        if ($process.Name -eq $HostName -or $isOurBrowser) {
            $found[[int] $process.ProcessId] = $true
            $queue.Enqueue($process)
        }
    }
    while ($queue.Count -gt 0) {
        $parent = $queue.Dequeue()
        foreach ($process in $all) {
            $id = [int] $process.ProcessId
            # Windows reuses numbers: a child cannot be older than its parent
            if ($process.ParentProcessId -eq $parent.ProcessId -and -not $found.ContainsKey($id) -and
                $process.Name -eq $BrowserName -and $process.CreationDate -ge $parent.CreationDate) {
                $found[$id] = $true
                $queue.Enqueue($process)
            }
        }
    }
    , [int[]] @($found.Keys)
}

# Processor time and memory of each process, by number. Those that have already ended are missing.
function Read-Processes([int[]] $Ids) {
    $cpuMs = @{}
    $bytes = [long] 0
    if ($Ids.Count -gt 0) {
        $names = @($HostName, $BrowserName) -replace '\.exe$', ''
        foreach ($process in @(Get-Process -Id $Ids -ErrorAction SilentlyContinue)) {
            try {
                if ($names -notcontains $process.ProcessName) { continue }
                $time = $process.TotalProcessorTime
                if ($null -eq $time) { continue }
                $cpuMs[[int] $process.Id] = $time.TotalMilliseconds
                $bytes += $process.PrivateMemorySize64
            }
            catch { Write-Verbose 'A process ended while it was being read.' }
        }
    }
    [pscustomobject] @{ CpuMs = $cpuMs; Bytes = $bytes }
}

# What grew between two readings. A key seen for the first time counts as zero, as in the program's meter.
function Measure-Growth([hashtable] $Before, [hashtable] $After) {
    $total = 0.0
    foreach ($key in $After.Keys) {
        if ($Before.ContainsKey($key)) { $total += [Math]::Max(0, $After[$key] - $Before[$key]) }
    }
    $total
}

# ---------- Graphics card ----------

# These classes have the same name in every language, unlike the counters of Get-Counter.
function Test-GpuCounter {
    try {
        $property = (Get-CimClass -ClassName $GpuClass -Verbose:$false).CimClassProperties['UtilizationPercentage']
        $type = $property.Qualifiers['CounterType']
        return $null -ne $type -and [long] $type.Value -eq $BusyTimeCounter
    }
    catch { return $false }
}

# Busy time that each engine of the graphics card has given to each process. $null if unavailable.
function Read-Gpu([int[]] $Ids) {
    try {
        $busy = @{}
        $clock = [double] 0
        foreach ($row in @(Get-CimInstance -ClassName $GpuClass -Verbose:$false `
                    -Property Name, UtilizationPercentage, Timestamp_Sys100NS)) {
            $clock = [double] $row.Timestamp_Sys100NS
            if ($row.Name -match '^pid_(\d+)_' -and $Ids -contains [int] $Matches[1]) {
                $busy[$row.Name] = [double] $row.UtilizationPercentage
            }
        }
        if ($clock -eq 0) { return $null }
        [pscustomobject] @{ Busy = $busy; Clock = $clock }
    }
    catch { return $null }
}

# ---------- Measuring ----------

function Measure-Situation([bool] $HasGpu) {
    $ids = Find-ProgramProcessIds
    $watch = [System.Diagnostics.Stopwatch]::StartNew()
    $previous = Read-Processes $ids
    $previousMs = $watch.Elapsed.TotalMilliseconds
    $startMs = $previousMs
    $previousGpu = $null
    if ($HasGpu) { $previousGpu = Read-Gpu $ids }
    $gpuBusy = @{}
    $gpuClock = 0.0
    $totalCpuMs = 0.0
    $peakCpu = 0.0
    $memory = New-Object System.Collections.Generic.List[double]
    $wasAlwaysRunning = $true

    for ($sample = 1; $watch.Elapsed.TotalSeconds -lt $Seconds; $sample++) {
        Start-Sleep -Seconds $SampleSeconds
        $isListDue = $sample % $SamplesPerProcessList -eq 0
        if ($isListDue) { $ids = Find-ProgramProcessIds }

        $current = Read-Processes $ids
        $nowMs = $watch.Elapsed.TotalMilliseconds
        $usedMs = Measure-Growth $previous.CpuMs $current.CpuMs
        $totalCpuMs += $usedMs
        $cpu = $usedMs / ($nowMs - $previousMs) / [Environment]::ProcessorCount * 100
        $peakCpu = [Math]::Max($peakCpu, $cpu)
        if ($current.CpuMs.Count -eq 0) { $wasAlwaysRunning = $false }
        $memory.Add($current.Bytes / 1MB)
        $previous = $current
        $previousMs = $nowMs

        if ($HasGpu -and $isListDue) {
            $gpu = Read-Gpu $ids
            if ($null -ne $gpu -and $null -ne $previousGpu) {
                $gpuClock += $gpu.Clock - $previousGpu.Clock
                foreach ($name in $gpu.Busy.Keys) {
                    if (-not $previousGpu.Busy.ContainsKey($name)) { continue }
                    $engine = $name -replace '^pid_\d+_', ''
                    if (-not $gpuBusy.ContainsKey($engine)) { $gpuBusy[$engine] = 0.0 }
                    $gpuBusy[$engine] += [Math]::Max(0, $gpu.Busy[$name] - $previousGpu.Busy[$name])
                }
            }
            $previousGpu = $gpu
        }
    }

    $gpuPercent = $null
    if ($gpuClock -gt 0) {
        # As in Task Manager: the busiest engine, not the sum of all
        $busiest = 0.0
        foreach ($value in $gpuBusy.Values) { $busiest = [Math]::Max($busiest, $value) }
        $gpuPercent = $busiest / $gpuClock * 100
    }
    $memoryStats = $memory | Measure-Object -Average -Maximum
    [pscustomobject] @{
        CpuAverage       = $totalCpuMs / ($previousMs - $startMs) / [Environment]::ProcessorCount * 100
        CpuPeak          = $peakCpu
        MemoryAverage    = $memoryStats.Average
        MemoryPeak       = $memoryStats.Maximum
        Gpu              = $gpuPercent
        WasAlwaysRunning = $wasAlwaysRunning
    }
}

# ---------- Report ----------

# Nothing that identifies the person: no user name, computer name, serial numbers or paths.
function Get-MachineLines([int[]] $Ids) {
    $cpu = @(Get-CimInstance -ClassName Win32_Processor -Property Name)[0]
    $memory = Get-CimInstance -ClassName Win32_ComputerSystem -Property TotalPhysicalMemory
    $windows = Get-CimInstance -ClassName Win32_OperatingSystem -Property Caption, BuildNumber
    $cards = @(Get-CimInstance -ClassName Win32_VideoController)
    $screens = @($cards | Where-Object { $_.CurrentHorizontalResolution } | ForEach-Object {
            '{0}x{1} at {2} Hz' -f $_.CurrentHorizontalResolution, $_.CurrentVerticalResolution, $_.CurrentRefreshRate
        })
    $monitors = 'unknown'
    try {
        Add-Type -AssemblyName System.Windows.Forms
        $monitors = @([System.Windows.Forms.Screen]::AllScreens).Count
    }
    catch { Write-Verbose 'Cannot count the monitors.' }

    $running = @(Get-Process -Id $Ids -ErrorAction SilentlyContinue)
    foreach ($entry in @(@('Program', $HostName), @('WebView2', $BrowserName))) {
        $version = 'unknown'
        foreach ($process in $running) {
            if ("$($process.ProcessName).exe" -ne $entry[1]) { continue }
            try { if ($process.FileVersion) { $version = $process.FileVersion } }
            catch { Write-Verbose 'Cannot read the version.' }
        }
        "- $($entry[0]): $version"
    }
    "- Processor: $("$($cpu.Name)".Trim()) ($([Environment]::ProcessorCount) logical processors)"
    "- Memory: $([Math]::Round($memory.TotalPhysicalMemory / 1GB)) GB"
    "- Graphics: $(@($cards | ForEach-Object { $_.Name }) -join ', ')"
    "- Windows: $("$($windows.Caption)".Trim()), build $($windows.BuildNumber)"
    "- Screen: $($screens -join ', '); monitors: $monitors"
}

function Format-Row([string] $Name, $Result) {
    if ($null -eq $Result) { return "| $Name | not measured | | | | |" }
    $gpu = 'n/a'
    if ($null -ne $Result.Gpu) { $gpu = "$(Format-Number $Result.Gpu '0.0') %" }
    '| {0} | {1} % | {2} % | {3} MB | {4} MB | {5} |' -f $Name,
    (Format-Number $Result.CpuAverage '0.00'), (Format-Number $Result.CpuPeak '0.00'),
    (Format-Number $Result.MemoryAverage '0'), (Format-Number $Result.MemoryPeak '0'), $gpu
}

# ---------- Steps ----------

# Wait: seconds between pressing Enter and measuring. Fully covered, the program asks the browser to
# save memory after 30 seconds, so that situation waits longer.
$situations = @(
    @{
        Name = 'Icons still, nothing on top'
        Wait = 15
        Text = Select-Text `
            'Leave the icons still. After pressing Enter, minimize ALL windows, this one too, and do not touch the mouse.' `
            'Deja los iconos quietos. Después de pulsar Intro, minimiza TODAS las ventanas, también esta, y no toques el ratón.'
    },
    @{
        Name = 'Icons moving (thrown nonstop)'
        Wait = 15
        Text = Select-Text `
            'After pressing Enter, minimize all windows. From the first beep to the second, keep grabbing and throwing icons.' `
            'Después de pulsar Intro, minimiza todas las ventanas. Desde el primer pitido hasta el segundo, agarra y lanza iconos sin parar.'
    },
    @{
        Name = 'A window on top'
        Wait = 15
        Text = Select-Text `
            'After pressing Enter, leave a normal window (Notepad, for example) over part of the desktop, click inside it and wait.' `
            'Después de pulsar Intro, deja una ventana normal (el Bloc de notas, por ejemplo) sobre parte del escritorio, haz clic dentro de ella y espera.'
    },
    @{
        Name = 'Full-screen game on top'
        Wait = 60
        Text = Select-Text `
            'Open a full-screen game now. Come back here, press Enter and return to the game. Stay in it until the second beep.' `
            'Abre ahora un juego a pantalla completa. Vuelve aquí, pulsa Intro y regresa al juego. Quédate en él hasta el segundo pitido.'
    }
)

$ids = Find-ProgramProcessIds
if ($ids.Count -eq 0) {
    Write-Host (Select-Text 'Physics Desktop is not running. Open it and run this again.' `
            'Escritorio con físicas no está abierto. Ábrelo y vuelve a ejecutar esto.')
    exit 1
}

while ($Icons -lt 1) {
    $answer = Read-Host (Select-Text 'How many icons are on the desktop?' '¿Cuántos iconos hay en el escritorio?')
    $number = 0
    if ([int]::TryParse($answer, [ref] $number)) { $Icons = $number }
}

$hasGpu = Test-GpuCounter
$rows = @()
for ($i = 0; $i -lt $situations.Count; $i++) {
    $situation = $situations[$i]
    Write-Host ''
    Write-Host "[$($i + 1)/$($situations.Count)] $($situation.Text)" -ForegroundColor Cyan
    $answer = Read-Host (Select-Text `
            "Press Enter to start (first beep in $($situation.Wait) s), or type S to skip" `
            "Pulsa Intro para empezar (primer pitido en $($situation.Wait) s), o escribe S para saltarlo")
    if ("$answer".Trim() -eq 's') {
        $rows += Format-Row $situation.Name $null
        continue
    }
    Start-Sleep -Seconds $situation.Wait
    Invoke-Beep 700
    $result = Measure-Situation $hasGpu
    Invoke-Beep 1000
    if (-not $result.WasAlwaysRunning) {
        Write-Warning (Select-Text 'The program was closed during this measurement. It does not count.' `
                'El programa se cerró durante esta medición. No cuenta.')
        $result = $null
    }
    $row = Format-Row $situation.Name $result
    Write-Host $row
    $rows += $row
}

$lines = @(
    '# Performance results'
    ''
    "Measured on $((Get-Date).ToString('yyyy-MM-dd', $Invariant)) with ``tools/measure.ps1``: $Icons icons, $Seconds s per situation, a sample every $SampleSeconds s."
    ''
    '| Situation | CPU, average | CPU, peak | Memory, average | Memory, peak | GPU, average |'
    '| --- | ---: | ---: | ---: | ---: | ---: |'
    $rows
    ''
    'CPU is a share of the whole machine (all logical processors). Memory is private bytes. Both add up the program and its WebView2 processes.'
    ''
    Get-MachineLines (Find-ProgramProcessIds)
)
$text = ($lines -join "`n") + "`n"

$folder = Join-Path (Split-Path -Parent $PSScriptRoot) 'docs'
if (-not (Test-Path -LiteralPath $folder -PathType Container)) { $folder = $PSScriptRoot }
$file = Join-Path $folder 'performance-results.md'
[System.IO.File]::WriteAllText($file, $text, (New-Object System.Text.UTF8Encoding $false))

Write-Host ''
Write-Host $text
Write-Host "$(Select-Text 'Saved in' 'Guardado en') $file"
