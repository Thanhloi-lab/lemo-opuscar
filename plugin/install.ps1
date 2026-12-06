param(
  [string]$Workspace = "",
  [string]$Logos = "",
  [string]$Aspect = "16:9",
  [string]$Lang = "vi",
  [string]$Voice = "",
  [switch]$SkipDeps,
  [switch]$ForceWorkspace
)

$ErrorActionPreference = "Stop"
$PluginSrc = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $PluginSrc
$Dest = Join-Path $HOME ".gemini\config\plugins\lemo-opuscar"

Write-Host "Installing Lemo-Opuscar plugin -> $Dest"
if (Test-Path $Dest) {
  Remove-Item -Recurse -Force $Dest
}
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $Dest) | Out-Null
Copy-Item -Recurse -Force $PluginSrc $Dest

# Record repo path (UTF-8 without BOM) so setup.sh finds this clone from any directory
$PosixRepo = ($RepoRoot -replace "\\", "/")
[System.IO.File]::WriteAllText((Join-Path $HOME ".lemo-opuscar-home"), "$PosixRepo`n", [System.Text.UTF8Encoding]::new($false))
Write-Host "Recorded library home ($PosixRepo) -> $HOME\.lemo-opuscar-home"

if (-not $SkipDeps) {
  $GitSh = "C:\Program Files\Git\bin\sh.exe"
  if (Test-Path $GitSh) {
    Write-Host "Checking library dependencies via setup.sh..."
    & $GitSh "$Dest\skills\lemo-opuscar\scripts\setup.sh"
  }
}

if ($Workspace) {
  $Py = Join-Path $RepoRoot ".venv\Scripts\python.exe"
  if (-not (Test-Path $Py)) { $Py = "python" }
  $env:PYTHONUTF8 = "1"
  $ArgsList = @((Join-Path $RepoRoot "studio\init_workspace.py"), $Workspace, "--aspect", $Aspect, "--lang", $Lang)
  if ($Logos) { $ArgsList += @("--logos", $Logos) }
  if ($Voice) { $ArgsList += @("--voice", $Voice) }
  if ($ForceWorkspace) { $ArgsList += "--force" }
  & $Py @ArgsList
}
