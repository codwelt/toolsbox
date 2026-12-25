<?php

namespace App\Support;

/** Decide si hay anuncios de AdSense y en qué páginas. */
class Ads
{
    public static function client(): ?string
    {
        $client = (string) config('adsense.client');

        return config('adsense.enabled') && preg_match('/^ca-pub-\d{16}$/', $client) ? $client : null;
    }

    /** Solo la portada, las páginas de país y las herramientas: nunca en errores 404 ni en los menús de los negocios. */
    public static function forPath(?string $path): ?array
    {
        $client = self::client();
        $slots = array_filter(config('adsense.slots', []), fn ($slot) => preg_match('/^\d+$/', (string) $slot));
        $isContent = trim((string) $path, '/') === '' || ToolCatalog::findByPath($path) || ToolCatalog::findCountry($path);

        if (! $client || ! $slots || ! $isContent) {
            return null;
        }

        return ['client' => $client, 'slots' => $slots, 'test' => ! app()->environment('production')];
    }
}
