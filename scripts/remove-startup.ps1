$startup = [Environment]::GetFolderPath('Startup')
$shortcutPath = Join-Path $startup 'Friday Assistant.lnk'
if (Test-Path -LiteralPath $shortcutPath) {
  Remove-Item -LiteralPath $shortcutPath -Force
  Write-Host 'Friday will no longer start when you sign in.'
} else {
  Write-Host 'No JARVIS startup shortcut was found.'
}
