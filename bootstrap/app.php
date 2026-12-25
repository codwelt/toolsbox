<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

// Tras un despliegue, las cachés anteriores al código nuevo romperían el sitio: se descartan solas.
$sources = array_map('filemtime', array_filter([
    ...glob(__DIR__.'/../config/*.php'),
    __DIR__.'/../resources/catalog/business.php',
    __DIR__.'/../routes/web.php',
    __FILE__,
], 'is_file'));

foreach (['config.php', 'routes-v7.php'] as $cache) {
    if (is_file($file = __DIR__.'/cache/'.$cache) && filemtime($file) < max($sources)) {
        @unlink($file);
    }
}

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->web(append: [
            \App\Http\Middleware\HandleInertiaRequests::class,
            \Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets::class,
        ]);

        //
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        //
    })->create();
