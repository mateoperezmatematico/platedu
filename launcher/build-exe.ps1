$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if (-not (Test-Path $csc)) {
  $csc = "C:\Windows\Microsoft.NET\Framework\v4.0.30319\csc.exe"
}
if (-not (Test-Path $csc)) {
  throw "No se encontro csc.exe (.NET Framework 4.x)."
}

$source = Join-Path $PSScriptRoot "PlatEduLauncher.cs"
$icon = Join-Path $root "src\assets\icons\platedu-icon.ico"
$outExe = Join-Path $root "PlatEdu.exe"

if (-not (Test-Path $icon)) {
  throw "No se encontro el icono: $icon"
}

& $csc `
  /nologo `
  /optimize+ `
  /target:winexe `
  /win32icon:"$icon" `
  /reference:System.dll `
  /reference:System.Core.dll `
  /reference:System.Drawing.dll `
  /reference:System.Windows.Forms.dll `
  /reference:System.IO.Compression.dll `
  /out:"$outExe" `
  "$source"

if ($LASTEXITCODE -ne 0) {
  throw "Error al compilar PlatEdu.exe (exit=$LASTEXITCODE)"
}

$item = Get-Item $outExe
Write-Output ("Compilado correctamente: {0} ({1} bytes)" -f $item.FullName, $item.Length)
