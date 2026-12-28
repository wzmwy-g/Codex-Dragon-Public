$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$dir = Join-Path $env:LOCALAPPDATA 'WhaleUsageWidget'
$env:WHALE_HOME = $dir
$exe = Join-Path $dir 'desktop-runtime\node_modules\electron\dist\electron.exe'
if (!(Test-Path -LiteralPath $exe)) {
  & node (Join-Path $PSScriptRoot 'install-desktop.mjs')
  if ($LASTEXITCODE) { throw 'Electron install failed' }
}
@{ enabled=$true; mode='follow-codex'; pluginRoot=$root; electronPath=$exe } | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $dir 'follow-config.json') -Encoding UTF8
$script = Join-Path $root 'desktop\supervisor.ps1'
& $script -DataDir $dir -Stop
Start-Sleep -Seconds 1
$pauseFile=Join-Path $dir 'pause-until-host-exit.json'
if(Test-Path -LiteralPath $pauseFile){Remove-Item -LiteralPath $pauseFile}
Start-Process -WindowStyle Hidden -FilePath 'powershell.exe' -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-File',('"' + $script + '"'),'-DataDir',('"' + $dir + '"'))
