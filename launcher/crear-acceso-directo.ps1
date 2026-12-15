param(
  [switch]$Desktop
)

$ErrorActionPreference = 'Stop'

$rootDir = Split-Path -Parent $PSScriptRoot
$appScript = Join-Path $PSScriptRoot 'platedu_app.pyw'
$iconPath = Join-Path $rootDir 'src\assets\icons\platedu-icon.ico'

if (-not (Test-Path $appScript)) {
  throw "No se encontro $appScript"
}
if (-not (Test-Path $iconPath)) {
  throw "No se encontro $iconPath"
}

$pywCmd = Get-Command pyw.exe -ErrorAction SilentlyContinue
if ($pywCmd) {
  $targetExe = $pywCmd.Source
} else {
  $pythonwCmd = Get-Command pythonw.exe -ErrorAction SilentlyContinue
  if ($pythonwCmd) {
    $targetExe = $pythonwCmd.Source
  } else {
    throw 'No se encontro pyw.exe ni pythonw.exe. Instala Python 3 desde https://www.python.org/downloads/'
  }
}

$shell = New-Object -ComObject WScript.Shell

function New-PlatEduShortcut([string]$lnkPath) {
  $shortcut = $shell.CreateShortcut($lnkPath)
  $shortcut.TargetPath = $targetExe
  $shortcut.Arguments = "`"$appScript`""
  $shortcut.WorkingDirectory = $rootDir
  $shortcut.IconLocation = "$iconPath,0"
  $shortcut.Description = 'PlatEdu Geo - Atlas Educativo Interactivo de Venezuela'
  $shortcut.WindowStyle = 1
  $shortcut.Save()
  Write-Output "Acceso directo creado: $lnkPath"
}

$rootShortcut = Join-Path $rootDir 'PlatEdu.lnk'
New-PlatEduShortcut $rootShortcut

if ($Desktop) {
  $desktopDir = [Environment]::GetFolderPath('Desktop')
  $desktopShortcut = Join-Path $desktopDir 'PlatEdu Geo.lnk'
  New-PlatEduShortcut $desktopShortcut
}
