@echo off
setlocal
cd /d "%~dp0"

set "HAS_CHANGES="
for /f "delims=" %%i in ('git status --porcelain') do set "HAS_CHANGES=1"

if not defined HAS_CHANGES (
  echo No hay cambios locales nuevos. Sincronizando rama actual con GitHub...
  git pull --rebase origin main
  if errorlevel 1 (
    if "%~1"=="" pause
    exit /b 1
  )
  git push -u origin main
  if "%~1"=="" pause
  exit /b %errorlevel%
)

if "%~1"=="" (
  set "MSG=Actualizacion %date% %time:~0,5%"
) else (
  set "MSG=%*"
)

git add -A
if errorlevel 1 (
  if "%~1"=="" pause
  exit /b 1
)

git commit -m "%MSG%"
if errorlevel 1 (
  if "%~1"=="" pause
  exit /b 1
)

git pull --rebase origin main
if errorlevel 1 (
  if "%~1"=="" pause
  exit /b 1
)

git push -u origin main
if "%~1"=="" pause
