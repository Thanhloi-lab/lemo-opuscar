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
  Get-ChildItem -Force $Dest | Remove-Item -Recurse -Force
} else {
  New-Item -ItemType Directory -Force -Path $Dest | Out-Null
}
Copy-Item -Recurse -Force (Join-Path $PluginSrc "*") $Dest

# Record repo path (UTF-8 without BOM) so setup.sh finds this clone from any directory
$PosixRepo = ($RepoRoot -replace "\\", "/")
[System.IO.File]::WriteAllText((Join-Path $HOME ".lemo-opuscar-home"), "$PosixRepo`n", [System.Text.UTF8Encoding]::new($false))
Write-Host "Recorded library home ($PosixRepo) -> $HOME\.lemo-opuscar-home"

# Link repo-tracked custom styles (my-styles/) -> ~/lemo-my-styles for portable multi-machine sync
$MyStylesSrc = Join-Path $RepoRoot "my-styles"
$MyStylesDest = Join-Path $HOME "lemo-my-styles"
if (Test-Path $MyStylesSrc) {
  if (-not (Test-Path $MyStylesDest)) {
    cmd /c mklink /J "$MyStylesDest" "$MyStylesSrc" | Out-Null
    Write-Host "Linked custom styles junction: $MyStylesDest -> $MyStylesSrc"
  } else {
    $item = Get-Item -Force $MyStylesDest
    if ($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) {
      Write-Host "Custom styles junction already present: $MyStylesDest"
    } else {
      Copy-Item -Recurse -Force (Join-Path $MyStylesSrc "*") $MyStylesDest
      Write-Host "Synced repo my-styles/ -> existing folder $MyStylesDest"
    }
  }
}

function Find-GitBash {
  $gitCmd = Get-Command git -ErrorAction SilentlyContinue
  if ($gitCmd) {
    $execPath = (& $gitCmd.Source --exec-path 2>$null)
    if ($execPath) {
      $cur = Split-Path -Parent $execPath
      for ($i = 0; $i -lt 4 -and $cur; $i++) {
        $cand = Join-Path $cur "bin\sh.exe"
        if (Test-Path $cand) { return $cand }
        $cur = Split-Path -Parent $cur
      }
    }
  }
  $stdCandidates = @(
    $(if ($env:ProgramFiles) { Join-Path $env:ProgramFiles "Git\bin\sh.exe" }),
    $(if (${env:ProgramFiles(x86)}) { Join-Path ${env:ProgramFiles(x86)} "Git\bin\sh.exe" }),
    $(if ($env:LOCALAPPDATA) { Join-Path $env:LOCALAPPDATA "Programs\Git\bin\sh.exe" })
  ) | Where-Object { $_ }
  foreach ($cand in $stdCandidates) {
    if (Test-Path $cand) { return $cand }
  }
  $shCmd = Get-Command sh -ErrorAction SilentlyContinue
  if ($shCmd) { return $shCmd.Source }
  return $null
}

if (-not $SkipDeps) {
  $GitSh = Find-GitBash
  if ($GitSh -and (Test-Path $GitSh)) {
    Write-Host "Checking library dependencies via setup.sh ($GitSh)..."
    & $GitSh "$Dest\skills\lemo-opuscar\scripts\setup.sh"
  } else {
    Write-Warning "Git Bash (sh.exe) not found. Install Git for Windows and run: sh `"$Dest\skills\lemo-opuscar\scripts\setup.sh`" deps"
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
