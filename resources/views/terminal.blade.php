<!doctype html>
<html lang="id"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#11142d">
<link rel="manifest" href="/kasir.webmanifest"><link rel="icon" href="/satuusaha.svg">
<link rel="apple-touch-icon" href="/satuusaha-192.png">
<title>Kasir • SatuUsaha</title>
@foreach ($assets as $asset)
@if (str_ends_with($asset, '.css'))
<link rel="stylesheet" href="{{ $asset }}">
@endif
@endforeach
</head><body><div id="terminal">Memuat kasir…</div><script type="module" src="{{ $assets[0] }}"></script></body></html>
