param(
  [string]$OutPath
)

$ErrorActionPreference = 'Stop'

$rootDir = Split-Path -Parent $PSScriptRoot
$srcPath = Join-Path $PSScriptRoot 'PlatEduLauncher.cs'
$iconPath = Join-Path $rootDir 'src\assets\icons\platedu-icon.ico'
$outExe = if ([string]::IsNullOrWhiteSpace($OutPath)) {
  Join-Path $rootDir 'PlatEdu.exe'
} else {
  [System.IO.Path]::GetFullPath($OutPath)
}

if (-not (Test-Path $srcPath)) {
  throw "No se encontro $srcPath"
}
if (-not (Test-Path $iconPath)) {
  throw "No se encontro $iconPath"
}

$csc64 = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$csc32 = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe'
if (Test-Path $csc64) {
  $csc = $csc64
} elseif (Test-Path $csc32) {
  $csc = $csc32
} else {
  throw 'No se encontro csc.exe (.NET Framework 4.x).'
}

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$zipPath = Join-Path ([System.IO.Path]::GetTempPath()) ("platedu-assets-" + [Guid]::NewGuid().ToString('N') + '.zip')

try {
  $zip = [System.IO.Compression.ZipFile]::Open($zipPath, [System.IO.Compression.ZipArchiveMode]::Create)
  try {
    $baseFiles = @('index.html', 'sw.js')
    foreach ($rel in $baseFiles) {
      $full = Join-Path $rootDir $rel
      if (-not (Test-Path $full)) {
        throw "Falta archivo requerido: $full"
      }
      [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
        $zip,
        $full,
        $rel.Replace('\', '/'),
        [System.IO.Compression.CompressionLevel]::Optimal
      ) | Out-Null
    }

    $srcDir = Join-Path $rootDir 'src'
    $runtimeFiles = Get-ChildItem -Path $srcDir -Recurse -File | Where-Object { $_.Extension -ne '.svg' }
    $count = 2
    foreach ($file in $runtimeFiles) {
      $relPath = $file.FullName.Substring($rootDir.Length + 1).Replace('\', '/')
      [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
        $zip,
        $file.FullName,
        $relPath,
        [System.IO.Compression.CompressionLevel]::Optimal
      ) | Out-Null
      $count++
    }
  }
  finally {
    $zip.Dispose()
  }

  $zipSize = (Get-Item $zipPath).Length
  Write-Output ("Recursos empaquetados: $count archivos (" + $zipSize + " bytes ZIP)")

  $cscOutput = & $csc /target:winexe /optimize+ /nologo /utf8output `
    /reference:System.dll `
    /reference:System.Drawing.dll `
    /reference:System.Windows.Forms.dll `
    /reference:System.IO.Compression.dll `
    /win32icon:"$iconPath" `
    /resource:"$zipPath",PlatEdu.assets.zip `
    /out:"$outExe" `
    "$srcPath" 2>&1

  if ($cscOutput) {
    $cscOutput | ForEach-Object { Write-Output $_ }
  }

  if ($LASTEXITCODE -ne 0) {
    $joined = ($cscOutput | Out-String)
    if ($joined -match 'CS0016|Acceso denegado|Access is denied') {
      Write-Output ''
      Write-Output '[AVISO] El antivirus de tu equipo (como Avast) bloqueo la escritura de PlatEdu.exe.'
      Write-Output 'Opciones:'
      Write-Output ('  1) Descarga PlatEdu.exe ya compilado desde GitHub Releases (despues de subir cambios con actualizar-github.bat):')
      Write-Output '     https://github.com/mateoperezmatematico/platedu/releases/latest/download/PlatEdu.exe'
      Write-Output ('  2) Si quieres compilarlo localmente, agrega una excepcion a "' + $rootDir + '" en tu antivirus y vuelve a ejecutar este script.')
    }
    throw "Error al compilar PlatEdu.exe (exit=$LASTEXITCODE)"
  }

  $item = Get-Item $outExe
  Write-Output ("Compilado correctamente: " + $item.FullName + " (" + $item.Length + " bytes)")
}
finally {
  if (Test-Path $zipPath) {
    Remove-Item -Force -ErrorAction SilentlyContinue $zipPath
  }
}
