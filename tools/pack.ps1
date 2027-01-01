<#
.SYNOPSIS
  Builds the program and leaves out/EscritorioFisico-<version>.zip ready to publish.
.PARAMETER Tag
  Release tag, such as v1.2.3. If given, it must match <Version> in the project file.
.PARAMETER SkipBuild
  Packs the .exe that is already built.
.EXAMPLE
  ./tools/pack.ps1
#>
[CmdletBinding()]
param([string] $Tag, [switch] $SkipBuild)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$root = Split-Path -Parent $PSScriptRoot
$app = Join-Path $root 'app'

$project = New-Object System.Xml.XmlDocument
$project.Load((Join-Path $app 'EscritorioFisico.csproj'))
$versionNode = $project.SelectSingleNode('/Project/PropertyGroup/Version')
if (-not $versionNode) { throw 'EscritorioFisico.csproj has no <Version>.' }
$version = $versionNode.InnerText.Trim()
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw "<Version> must look like 1.2.3, not '$version'." }
if ($PSBoundParameters.ContainsKey('Tag') -and $Tag -cne "v$version") {
    throw "The tag is '$Tag' but the project is version $version. The tag must be v$version."
}

if (-not $SkipBuild) {
    & dotnet build $app -c Release --no-incremental
    if ($LASTEXITCODE -ne 0) { throw "The build failed (code $LASTEXITCODE)." }
}

$bin = Join-Path $app 'bin/Release/net48'
$files = @(
    (Join-Path $bin 'EscritorioFisico.exe'),
    (Join-Path $bin 'EscritorioFisico.exe.config'),
    (Join-Path $app 'README.txt'),
    (Join-Path $app 'LEEME.txt'),
    (Join-Path $app 'LICENCIAS.txt'),
    (Join-Path $root 'LICENSE')
)
foreach ($file in $files) {
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { throw "Missing file: $file" }
}

# The in-app updater rejects an .exe that doesn't meet these two conditions.
$info = [System.Diagnostics.FileVersionInfo]::GetVersionInfo($files[0])
$built = '{0}.{1}.{2}' -f $info.FileMajorPart, $info.FileMinorPart, $info.FileBuildPart
if ($built -ne $version) { throw "The .exe says it is version $built, not $version." }
if ($info.InternalName -cne 'EscritorioFisico.exe') { throw "Unexpected InternalName in the .exe: '$($info.InternalName)'." }

$name = "EscritorioFisico-$version"
$out = Join-Path $root 'out'
$folder = Join-Path $out $name
$zip = Join-Path $out "$name.zip"
if (Test-Path -LiteralPath $folder) { Remove-Item -LiteralPath $folder -Recurse -Force }
if (Test-Path -LiteralPath $zip) { Remove-Item -LiteralPath $zip -Force }
New-Item -ItemType Directory -Path $folder -Force | Out-Null
Copy-Item -LiteralPath $files -Destination $folder

# Written entry by entry because Windows PowerShell 5.1 can store '\' in the names inside a ZIP.
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$archive = [System.IO.Compression.ZipFile]::Open($zip, [System.IO.Compression.ZipArchiveMode]::Create)
try {
    foreach ($file in $files) {
        $leaf = Split-Path -Leaf $file
        [void] [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
            $archive, (Join-Path $folder $leaf), "$name/$leaf", [System.IO.Compression.CompressionLevel]::Optimal)
    }
}
finally { $archive.Dispose() }

Write-Host "Ready: $zip"
Write-Host "SHA-256: $((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant())"
