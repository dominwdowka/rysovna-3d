@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $node=(Get-Command node.exe -ErrorAction SilentlyContinue | Select-Object -First 1).Source; if (-not $node) { $runtime=Get-AppxPackage -Name 'OpenAI.CodexPrimaryRuntime*' | Select-Object -First 1; if ($runtime) { $node=Join-Path $runtime.InstallLocation 'dependencies\node\bin\node.exe' } }; $cli=(Get-Command codex.exe -ErrorAction SilentlyContinue | Select-Object -First 1).Source; if (-not $cli) { $app=Get-AppxPackage -Name 'OpenAI.Codex' | Select-Object -First 1; if ($app) { $cli=Join-Path $app.InstallLocation 'app\resources\codex.exe' } }; if ($node -and $cli -and (Test-Path -LiteralPath $node) -and (Test-Path -LiteralPath $cli)) { $env:RYSOVNA_CODEX=$cli; & $node 'local.mjs' '--open' } else { Write-Host 'Pro primy prevod potrebujes Node.js 20+ a Codex. Oteviram bezny rezim.'; Start-Process -FilePath (Resolve-Path 'dist\index.html').Path; Start-Sleep -Seconds 4 }"
if errorlevel 1 pause

