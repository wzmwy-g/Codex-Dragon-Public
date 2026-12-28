$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$dir = Join-Path $env:LOCALAPPDATA 'WhaleUsageWidget'
$env:WHALE_HOME = $dir
$exe = Join-Path $dir 'desktop-runtime\node_modules\electron\dist\electron.exe'
if (!(Test-Path -LiteralPath $exe)) {
  & node (Join-Path $PSScriptRoot 'install-desktop.mjs')
  if ($LASTEXITCODE) { throw 'Electron install failed' }
}
$configPath = Join-Path $dir 'follow-config.json'
$mode = 'follow-codex'
$autoStart = $true
if (Test-Path -LiteralPath $configPath) {
  $previous = Get-Content -LiteralPath $configPath -Raw -Encoding UTF8 | ConvertFrom-Json
  if ($previous.mode -eq 'standalone') { $mode = 'standalone' }
  $autoStart = if ($null -ne $previous.autoStart) { [bool]$previous.autoStart } else { $mode -eq 'follow-codex' }
}
@{ enabled=$true; autoStart=$autoStart; mode=$mode; pluginRoot=$root; electronPath=$exe; loginFolder=[Environment]::GetFolderPath('Startup') } | ConvertTo-Json | Set-Content -LiteralPath $configPath -Encoding UTF8
$script = Join-Path $root 'desktop\supervisor.ps1'
& $script -DataDir $dir -Stop
Start-Sleep -Seconds 1
$pauseFile=Join-Path $dir 'pause-until-host-exit.json'
if(Test-Path -LiteralPath $pauseFile){Remove-Item -LiteralPath $pauseFile}
Start-Process -WindowStyle Hidden -FilePath 'powershell.exe' -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-File',('"' + $script + '"'),'-DataDir',('"' + $dir + '"'))
