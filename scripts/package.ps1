$ErrorActionPreference = 'Stop'

$projectRoot = Resolve-Path (Join-Path $PSScriptRoot '..')
$distRoot = Join-Path $projectRoot 'dist'
$releaseRoot = Join-Path $projectRoot 'releases'

Push-Location $projectRoot
try {
  npm run build
  if ($LASTEXITCODE -ne 0) {
    throw 'Extension build failed.'
  }

  $manifestPath = Join-Path $distRoot 'manifest.json'
  $manifest = [IO.File]::ReadAllText($manifestPath, [Text.Encoding]::UTF8) | ConvertFrom-Json
  New-Item -ItemType Directory -Force $releaseRoot | Out-Null
  $archive = Join-Path $releaseRoot "location-privacy-guard-$($manifest.version)-chrome.zip"

  if (Test-Path $archive) {
    Remove-Item -LiteralPath $archive -Force
  }
  Compress-Archive -Path (Join-Path $distRoot '*') -DestinationPath $archive -CompressionLevel Optimal
  Write-Output $archive
}
finally {
  Pop-Location
}
