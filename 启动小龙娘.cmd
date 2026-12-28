@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start-fleet.ps1"
if errorlevel 1 pause
