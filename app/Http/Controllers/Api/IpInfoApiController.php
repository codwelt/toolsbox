<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

class IpInfoApiController extends Controller
{
    public function show(Request $request)
    {
        $ip = $this->visitorIp($request);
        $isPublic = filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) !== false;
        $host = $isPublic ? @gethostbyaddr($ip) : false;
        $country = strtoupper((string) $request->headers->get('cf-ipcountry'));

        return response()->json([
            'ip' => $ip,
            'is_ipv6' => filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV6) !== false,
            'is_private' => filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE) === false,
            'is_reserved' => filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_RES_RANGE) === false,
            // Sin nombre registrado, gethostbyaddr devuelve la propia IP.
            'host' => $host && $host !== $ip ? $host : null,
            // Cloudflare usa XX si no lo sabe y T1 para la red Tor.
            'country' => preg_match('/^[A-Z]{2}$/', $country) && $country !== 'XX' ? $country : null,
            'is_tor' => $country === 'T1',
            'protocol' => $request->getProtocolVersion(),
            'user_agent' => $request->userAgent(),
            'headers' => [
                'x_forwarded_for' => $request->headers->get('x-forwarded-for'),
                'x_real_ip' => $request->headers->get('x-real-ip'),
                'accept_language' => $request->headers->get('accept-language'),
            ],
        ])->header('Cache-Control', 'no-store, private');
    }

    /** Cloudflare escribe CF-Connecting-IP; X-Forwarded-For puede traer valores que puso el propio visitante. */
    private function visitorIp(Request $request): string
    {
        $candidates = [
            $request->headers->get('cf-connecting-ip'),
            explode(',', (string) $request->headers->get('x-forwarded-for'))[0],
        ];
        foreach ($candidates as $candidate) {
            if (filter_var(trim((string) $candidate), FILTER_VALIDATE_IP)) {
                return trim($candidate);
            }
        }

        return (string) $request->ip();
    }
}
