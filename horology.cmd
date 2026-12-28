@echo off
rem .\horology.cmd setup, for Windows. The work is in scripts\setup\setup.mjs (runbook: docs\runbook\setup\local_install.md).
where node >nul 2>nul
if errorlevel 1 (
  echo Horology needs Node.js 22 or newer. Install it from https://nodejs.org, then run this again. 1>&2
  exit /b 1
)
node "%~dp0scripts\setup\setup.mjs" %*
exit /b %errorlevel%
