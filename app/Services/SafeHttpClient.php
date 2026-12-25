<?php

namespace App\Services;

use App\Exceptions\BlockedUrlException;
use GuzzleHttp\Psr7\Uri;
use GuzzleHttp\Psr7\UriResolver;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;

/**
 * Descarga URLs escritas por usuarios sin permitir que alcancen la red interna (SSRF).
 *
 * Cada salto se valida y la conexión se fija a la IP ya validada, para que ni una
 * redirección ni un cambio de DNS lleven la petición a una dirección privada.
 */
class SafeHttpClient
{
    private const MAX_REDIRECTS = 5;

    private const MAX_BYTES = 10 * 1024 * 1024;

    public function get(string $url, array $headers = [], int $timeout = 10): Response
    {
        for ($hop = 0; $hop <= self::MAX_REDIRECTS; $hop++) {
            [$host, $port, $ip] = $this->resolvePublicTarget($url);

            $response = Http::withHeaders($headers)
                ->timeout($timeout)
                ->withOptions([
                    'allow_redirects' => false,
                    'proxy' => '',
                    'curl' => [CURLOPT_RESOLVE => ["{$host}:{$port}:{$ip}"]],
                    'progress' => function ($total, $downloaded) {
                        if ($downloaded > self::MAX_BYTES) {
                            throw new \RuntimeException('La respuesta es demasiado grande.');
                        }
                    },
                ])
                ->get($url);

            $location = $response->header('Location');
            if (! $response->redirect() || $location === '') {
                return $response;
            }

            $url = (string) UriResolver::resolve(new Uri($url), new Uri($location));
        }

        throw new \RuntimeException('Demasiadas redirecciones.');
    }

    /** @return array{0: string, 1: int, 2: string} host, puerto e IP pública */
    private function resolvePublicTarget(string $url): array
    {
        $parts = parse_url($url) ?: [];
        $scheme = strtolower($parts['scheme'] ?? '');
        $host = $parts['host'] ?? '';
        $port = $parts['port'] ?? ($scheme === 'http' ? 80 : 443);

        if (! in_array($scheme, ['http', 'https'], true) || $host === '' || ! in_array($port, [80, 443], true)) {
            throw new BlockedUrlException('URL no permitida.');
        }

        $ips = $this->resolve(trim($host, '[]'));
        if ($ips === []) {
            throw new \RuntimeException('No se pudo resolver el dominio.');
        }

        foreach ($ips as $ip) {
            if (! self::isPublicIp($ip)) {
                throw new BlockedUrlException('URL no permitida.');
            }
        }

        return [$host, $port, str_contains($ips[0], ':') ? "[{$ips[0]}]" : $ips[0]];
    }

    /** @return list<string> */
    private function resolve(string $host): array
    {
        if (filter_var($host, FILTER_VALIDATE_IP)) {
            return [$host];
        }

        $ipv4 = gethostbynamel($host) ?: [];
        if ($ipv4 !== []) {
            return $ipv4;
        }

        return array_column(@dns_get_record($host, DNS_AAAA) ?: [], 'ipv6');
    }

    public static function isPublicIp(string $ip): bool
    {
        if (! filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
            return false;
        }

        if (str_contains($ip, ':')) {
            // Solo unicast global (2000::/3); fuera 6to4, que encapsula direcciones IPv4.
            $bytes = inet_pton($ip);

            return (ord($bytes[0]) & 0xE0) === 0x20 && ! str_starts_with($bytes, "\x20\x02");
        }

        $long = ip2long($ip);

        // CGNAT 100.64.0.0/10 y multicast 224.0.0.0/4 no están cubiertos por los filtros de PHP.
        return ($long & 0xFFC00000) !== ip2long('100.64.0.0') && ($long & 0xF0000000) !== ip2long('224.0.0.0');
    }
}
