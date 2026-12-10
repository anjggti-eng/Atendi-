# Prepara a pasta site/downloads com os instaladores mais recentes.
#
# Uso:
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/preparar-site.ps1
#
# O que faz:
#   1. le a versao do package.json;
#   2. copia AutoSetup/Portable/ZIP de out\ para site\downloads\ com nomes limpos;
#   3. calcula SHA-256 e grava SHA256SUMS.txt;
#   4. reescreve site\downloads.js e ajusta a versao em site\config.js.
#
# Os binarios NAO entram no git: o site (Vercel) aponta para os assets do
# GitHub Release. Antes de publicar o site com uma versao nova, envie os
# instaladores para o release com:
#   node scripts/publicar-release.js v<versao>
#
# Uso alternativo (arquivos locais, ex.: testar o site com python http.server):
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/preparar-site.ps1 -BaseUrl ''

param(
  [string]$Origem = (Join-Path $PSScriptRoot '..\out'),
  [string]$Destino = (Join-Path $PSScriptRoot '..\site\downloads'),
  # Prefixo das URLs de download. Vazio = caminho relativo (site/downloads).
  # Padrao: assets do GitHub Release da versao atual.
  [string]$BaseUrl = ''
)

$ErrorActionPreference = 'Stop'

$raiz = Split-Path -Parent $PSScriptRoot
$site = Join-Path $raiz 'site'
$configPath = Join-Path $site 'config.js'
$manifestPath = Join-Path $site 'downloads.js'

$pkg = Get-Content (Join-Path $raiz 'package.json') -Raw | ConvertFrom-Json
$versao = $pkg.version
$versaoCurta = ($versao -split '-')[0]
$hoje = Get-Date -Format 'yyyy-MM-dd'

if (-not $PSBoundParameters.ContainsKey('BaseUrl')) {
  $BaseUrl = "https://github.com/anjggti-eng/Atendi-/releases/download/v$versao"
}
$prefixoUrl = if ($BaseUrl) { $BaseUrl.TrimEnd('/') + '/' } else { 'downloads/' }

if (-not (Test-Path -LiteralPath $Origem)) {
  throw "Pasta de artefatos nao encontrada: $Origem"
}

New-Item -ItemType Directory -Path $Destino -Force | Out-Null

$mapa = @(
  @{ chave = 'setup'; padrao = 'Ateendi+-win-AutoSetup-*-x64.exe'; nome = 'Ateendi-Setup-x64.exe' },
  @{ chave = 'portable'; padrao = 'Ateendi+-win-Portable-*-x64.exe'; nome = 'Ateendi-Portable-x64.exe' },
  @{ chave = 'zip'; padrao = 'Ateendi+-win-Installer-*-x64.zip'; nome = 'Ateendi-Windows-x64.zip' }
)

$itens = @()
$linhas = @()
$faltando = @()

foreach ($item in $mapa) {
  $candidatos = Get-ChildItem -LiteralPath $Origem -File |
    Where-Object { $_.Name -like $item.padrao }

  if (-not $candidatos) {
    $faltando += $item.chave
    Write-Warning "Nao encontrei $($item.padrao) em $Origem"
    continue
  }

  $daVersao = @($candidatos | Where-Object { $_.Name -like "*$versao*" })
  $origemArquivo = (@($daVersao) + @($candidatos) |
      Sort-Object LastWriteTime -Descending |
      Select-Object -First 1)

  $destinoArquivo = Join-Path $Destino $item.nome
  Copy-Item -LiteralPath $origemArquivo.FullName -Destination $destinoArquivo -Force

  $hash = (Get-FileHash -LiteralPath $destinoArquivo -Algorithm SHA256).Hash.ToLowerInvariant()
  $tamanho = (Get-Item -LiteralPath $destinoArquivo).Length

  $itens += [pscustomobject]@{
    chave   = $item.chave
    arquivo = "$prefixoUrl$($item.nome)"
    tamanho = $tamanho
    sha256  = $hash
  }

  $linhas += "$hash  $($item.nome)"
  Write-Host ("  {0,-9} {1,-32} {2,10:N0} KB" -f $item.chave, $item.nome, ($tamanho / 1KB))
}

if (-not $itens) {
  throw "Nenhum instalador encontrado em $Origem. Rode o build antes."
}

$linhas | Set-Content -LiteralPath (Join-Path $Destino 'SHA256SUMS.txt') -Encoding ASCII

$manifesto = @(
  '/* Gerado por scripts/preparar-site.ps1 — nao edite a mao. */',
  'window.ATEENDI_DOWNLOADS = {'
)
foreach ($i in $itens) {
  $manifesto += "  $($i.chave): {"
  $manifesto += "    arquivo: '$($i.arquivo)',"
  $manifesto += "    tamanho: $($i.tamanho),"
  $manifesto += "    sha256: '$($i.sha256)',"
  $manifesto += '  },'
}
$manifesto += '};'
[System.IO.File]::WriteAllText(
  $manifestPath,
  ($manifesto -join "`r`n") + "`r`n",
  (New-Object System.Text.UTF8Encoding($false))
)

$config = Get-Content -LiteralPath $configPath -Raw -Encoding UTF8
$config = $config -replace "versao: '[^']*'", "versao: '$versao'"
$config = $config -replace "versaoCurta: '[^']*'", "versaoCurta: '$versaoCurta'"
$config = $config -replace "lancamento: '[^']*'", "lancamento: '$hoje'"
[System.IO.File]::WriteAllText(
  $configPath,
  $config,
  (New-Object System.Text.UTF8Encoding($false))
)

Write-Host ''
Write-Host "Site pronto para a versao $versao."
Write-Host "  paginas:  $site"
Write-Host "  arquivos: $Destino"
if ($faltando.Count -gt 0) {
  Write-Warning "Faltaram: $($faltando -join ', '). Os links desses cards vao falhar."
}
Write-Host ''
Write-Host 'Proximo passo: envie o conteudo de site\ para o seu dominio (HTTPS).'
