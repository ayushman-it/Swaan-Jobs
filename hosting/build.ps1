$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$env:EXPO_PUBLIC_SWAAN_PREVIEW = '1'
$env:EXPO_OFFLINE = '1'
$env:CI = '1'
$env:EXPO_NO_TELEMETRY = '1'
$target = 'dist/swaan-web'
node node_modules/expo/bin/cli export --platform web --max-workers 2 --output-dir $target
if ($LASTEXITCODE -ne 0 -or !(Test-Path "$target/index.html")) { throw 'Web export failed' }
Copy-Item -LiteralPath 'hosting/api' -Destination $target -Recurse -Force
Copy-Item -LiteralPath 'hosting/.htaccess' -Destination $target -Force
$manifest = Get-Content -Raw -LiteralPath "$target/pwa/manifest.json" | ConvertFrom-Json
$description = [System.Net.WebUtility]::HtmlEncode($manifest.description)
$shareTitle = 'Swaan Jobs | Find local jobs and hire talent'
$meta = @"
<style>
  [id="chat-list-item"], [id="chat-list-item"] * { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
  #swaan-tabs { box-shadow: 0 3px 18px rgba(21,21,21,.12); }
  @supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
    #swaan-tabs {
      background-color: rgba(255,255,255,.79) !important;
      -webkit-backdrop-filter: saturate(155%) blur(20px);
      backdrop-filter: saturate(155%) blur(20px);
    }
  }
  @media (prefers-reduced-transparency: reduce) {
    #swaan-tabs { background-color: white !important; -webkit-backdrop-filter: none; backdrop-filter: none; }
  }
  html, body, #root { background: #fff; overscroll-behavior-y: none; }
  #swaan-screen, #swaan-chat, #swaan-tab-screen {
    padding-top: env(safe-area-inset-top, 0px) !important;
    padding-bottom: env(safe-area-inset-bottom, 0px) !important;
  }
  #swaan-tab-screen { padding-bottom: 0 !important; }
  #swaan-floating { padding-bottom: max(8px, calc(env(safe-area-inset-bottom, 0px) - 14px)) !important; }
  @supports (-webkit-touch-callout: none) {
    #swaan-screen, #swaan-chat, #swaan-tab-screen {
      padding-top: env(safe-area-inset-top, 0px) !important;
    }
    #swaan-chat { padding-bottom: max(12px, env(safe-area-inset-bottom, 0px)) !important; }
  }
  html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
  body, button, input, textarea, a, [role="button"], [role="tab"], [role="checkbox"] { touch-action: manipulation; }
  @media (pointer: coarse) {
    input:not([type=range]), textarea, select { font-size: max(16px, 1rem) !important; }
  }
</style>
<link rel="manifest" href="/pwa/manifest.json" />
<link rel="apple-touch-icon" sizes="180x180" href="/pwa/swaan-180.png" />
<link rel="icon" type="image/png" sizes="64x64" href="/pwa/swaan-64.png" />
<meta name="application-name" content="Swaan Jobs" />
<meta name="description" content="$description" />
<meta name="theme-color" content="#ffffff" />
<meta name="mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-title" content="Swaan Jobs" />
<meta name="apple-mobile-web-app-status-bar-style" content="default" />
<script src="/pwa/install.js"></script>
<script type="module" src="/pwa/push.js"></script>
<meta property="og:site_name" content="Swaan Jobs" />
<meta property="og:title" content="$shareTitle" />
<meta property="og:description" content="$description" />
<meta property="og:type" content="website" />
<meta property="og:image" content="https://swaanjobs.cuboidsoft.in/swaan-share.png" />
<meta property="og:image:type" content="image/png" />
<meta property="og:image:alt" content="Swaan Jobs logo" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta name="twitter:title" content="$shareTitle" />
<meta name="twitter:description" content="$description" />
<meta name="twitter:image:alt" content="Swaan Jobs logo" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:image" content="https://swaanjobs.cuboidsoft.in/swaan-share.png" />
"@
$html = Get-Content -Raw -LiteralPath "$target/index.html" -Encoding UTF8
$release = [regex]::Match($html,'entry-([a-f0-9]+)\.js').Groups[1].Value
if (!$release) {throw 'Web release identifier missing'}
$meta = $meta.Replace('/pwa/install.js','/pwa/install.js?release=' + $release)
if (!(Test-Path "$target/swaan-share.png") -or !$html.Contains('</head>')) {throw 'Share assets unavailable'}
[IO.File]::WriteAllText((Resolve-Path "$target/index.html").Path,$html.Replace('shrink-to-fit=no','shrink-to-fit=no, viewport-fit=cover').Replace('<link rel="icon" href="/favicon.ico"/>','').Replace('</head>', $meta + '</head>'))
Compress-Archive -Path "$target/*" -DestinationPath 'dist/swaan-web.zip' -Force
