$ErrorActionPreference = 'Stop'
$project = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$startup = [Environment]::GetFolderPath('Startup')
$shortcutPath = Join-Path $startup 'Friday Assistant.lnk'
$powershell = (Get-Command powershell.exe).Source
$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = $powershell
$shortcut.Arguments = "-NoProfile -WindowStyle Hidden -File `"$project\scripts\startup-launch.ps1`""
$shortcut.WorkingDirectory = $project
$shortcut.WindowStyle = 7
$shortcut.Description = 'Start the local Friday assistant when Windows signs in.'
$shortcut.Save()
Write-Host "Startup shortcut installed: $shortcutPath"
Write-Host 'Friday will open after you sign in. Click INITIALISE to enable audio and the microphone.'
