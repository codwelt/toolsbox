<!DOCTYPE html>
@php($meta = $page['props']['meta'] ?? \App\Support\ToolCatalog::meta(request()->path()))
<html lang="{{ $meta['lang'] ?? 'es' }}">

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title inertia>{{ $meta['title'] }}</title>
    <meta name="description" content="{{ $meta['description'] }}">
    @if ($meta['canonical'])
        <link rel="canonical" href="{{ $meta['canonical'] }}">
        <meta property="og:url" content="{{ $meta['canonical'] }}">
        <meta name="robots" content="max-image-preview:large, max-snippet:-1">
        @isset($meta['markdown'])
            <link rel="alternate" type="text/markdown" href="{{ $meta['markdown'] }}">
            <link rel="describedby" type="text/plain" href="/llms.txt">
        @endisset
        @foreach ($meta['alternates'] ?? [] as $lang => $url)
            <link rel="alternate" hreflang="{{ $lang }}" href="{{ $url }}">
        @endforeach
    @else
        <meta name="robots" content="noindex">
    @endif
    @if ($adsClient = \App\Support\Ads::client())
        <meta name="google-adsense-account" content="{{ $adsClient }}">
    @endif
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="ToolsBox de Codwelt">
    <meta property="og:locale" content="{{ strlen($meta['lang'] ?? 'es') > 2 ? str_replace('-', '_', $meta['lang']) : 'es_CO' }}">
    <meta property="og:title" content="{{ $meta['title'] }}">
    <meta property="og:description" content="{{ $meta['description'] }}">
    <meta property="og:image" content="{{ $meta['image'] }}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="{{ $meta['title'] }}">
    <meta name="twitter:description" content="{{ $meta['description'] }}">
    <meta name="twitter:image" content="{{ $meta['image'] }}">
    @foreach ($meta['jsonLd'] as $schema)
        <script type="application/ld+json">{!! json_encode($schema, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) !!}</script>
    @endforeach

    <!-- Favicons generados con Toolsbox Codwelt -->
    <link rel="icon" type="image/x-icon" href="/favicon.ico">
    <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">
    <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
    <link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png">
    <link rel="icon" type="image/png" sizes="96x96" href="/favicon-96x96.png">
    <link rel="apple-touch-icon" sizes="180x180" href="/favicon-180x180.png">
    <link rel="icon" type="image/png" sizes="192x192" href="/favicon-192x192.png">
    {{-- Google Tag Manager --}}
    @if (app()->environment('production') && config('services.gtm.id'))
        <!-- Google Tag Manager -->
        <script>
            // Las etiquetas HTML del contenedor cargaban AdSense en todas las páginas. Los anuncios se controlan en config/adsense.php.
            window.dataLayer = [{ 'gtm.blocklist': ['html'] }];
            (function (w, d, s, l, i) {
                w[l] = w[l] || []; w[l].push({
                    'gtm.start':
                        new Date().getTime(), event: 'gtm.js'
                }); var f = d.getElementsByTagName(s)[0],
                    j = d.createElement(s), dl = l != 'dataLayer' ? '&l=' + l : ''; j.async = true; j.src =
                        'https://www.googletagmanager.com/gtm.js?id=' + i + dl; f.parentNode.insertBefore(j, f);
            })(window, document, 'script', 'dataLayer', '{{ config('services.gtm.id') }}');
        </script>
        <!-- End Google Tag Manager -->
    @endif
    <link rel="preload" href="{{ Vite::asset('resources/fonts/figtree.woff2') }}" as="font" type="font/woff2" crossorigin>
    <meta name="theme-color" content="#0b4f5c">

    <!-- Scripts -->
    @if (Route::has('login'))
        @routes
    @endif
    @vite(['resources/css/app.css', 'resources/js/app.js', "resources/js/Pages/{$page['component']}.vue"])
    @inertiaHead
</head>

<body>
    {{-- Google Tag Manager (noscript) --}}
    @if (app()->environment('production') && config('services.gtm.id'))
        <!-- Google Tag Manager (noscript) -->
        <noscript>
            <iframe src="https://www.googletagmanager.com/ns.html?id={{ config('services.gtm.id') }}" height="0" width="0"
                style="display:none;visibility:hidden"></iframe>
        </noscript>
        <!-- End Google Tag Manager (noscript) -->
    @endif

    {{-- El HTML generado en el build se ve antes de cargar JavaScript; Vue lo reemplaza por la misma página ya interactiva. --}}
    <div id="app" data-page="{{ json_encode($page) }}">{!! \App\Support\ToolCatalog::prerendered(request()->path()) !!}</div>
</body>

</html>
