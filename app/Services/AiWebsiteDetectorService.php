<?php

namespace App\Services;

use App\Services\Concerns\ReadsWebPages;
use DOMXPath;
use Illuminate\Support\Str;

class AiWebsiteDetectorService
{
    use ReadsWebPages;

    /**
     * Huellas de cada constructor. Se buscan solo en la meta generator, en los dominios desde los que
     * la página carga recursos y en atributos propios; nunca en el texto visible.
     *
     * kind: "ai" genera la web a partir de instrucciones; "optional" es un constructor visual que
     * ofrece IA, pero que se puede usar sin ella.
     */
    private const BUILDERS = [
        ['Lovable', 'ai', ['lovable'], ['lovable.app', 'lovable.dev', 'gpteng.co'], ['data-lov-id', '/lovable-uploads/']],
        ['v0 (Vercel)', 'ai', ['v0.app', 'v0.dev'], ['v0.app', 'v0.dev'], ['data-v0-t']],
        ['Bolt', 'ai', ['bolt.new'], ['bolt.new', 'bolt.host'], []],
        ['Base44', 'ai', ['base44'], ['base44.com', 'base44.app'], []],
        ['Replit', 'ai', ['replit'], ['replit.app', 'replit.dev'], []],
        ['Emergent', 'ai', ['emergent'], ['emergentagent.com', 'emergent.sh'], ['id="emergent-badge"']],
        ['Manus', 'ai', ['manus'], ['manus.space', 'manuscdn.com'], []],
        ['Gamma', 'ai', ['gamma'], ['gamma.site', 'gamma.app'], []],
        ['Durable', 'ai', ['durable'], ['durable.co', 'durable.ai'], []],
        ['10Web', 'ai', ['10web'], ['10web.io', '10web.me'], []],
        ['Framer', 'optional', ['framer'], ['framer.com', 'framerusercontent.com', 'framer.website'], []],
        ['Wix', 'optional', ['wix.com'], ['wixstatic.com', 'parastorage.com'], []],
        ['Hostinger Website Builder', 'optional', ['hostinger website builder', 'zyro'], ['zyrosite.com'], []],
        ['GoDaddy Website Builder', 'optional', ['go daddy', 'godaddy', 'starfield'], ['wsimg.com'], []],
        ['Webflow', 'optional', ['webflow'], ['website-files.com', 'webflow.io'], ['data-wf-page']],
        ['Squarespace', 'optional', ['squarespace'], ['squarespace-cdn.com', 'squarespace.com'], []],
    ];

    /** Tecnologías habituales: [grupo, nombre, patrón sobre el HTML]. No dicen nada sobre el uso de IA. */
    private const TECHNOLOGIES = [
        ['Gestor de contenidos', 'WordPress', '#/wp-(content|includes)/|name="generator" content="WordPress#i'],
        ['Constructor visual', 'Elementor', '#/plugins/elementor/|class="[^"]*\belementor\b#i'],
        ['Constructor visual', 'Divi', '#/themes/Divi/#i'],
        ['Tienda', 'WooCommerce', '#/plugins/woocommerce/#i'],
        ['Tienda', 'Shopify', '#cdn\.shopify\.com#i'],
        ['Tienda', 'PrestaShop', '#name="generator" content="PrestaShop#i'],
        ['Tienda', 'Magento', '#/static/version\d+/frontend/|data-mage-init#i'],
        ['Tienda', 'Tiendanube', '#(tiendanube|nuvemshop|mitiendanube)\.com#i'],
        ['Gestor de contenidos', 'Joomla', '#name="generator" content="Joomla#i'],
        ['Gestor de contenidos', 'Drupal', '#name="generator" content="Drupal|data-drupal-#i'],
        ['Gestor de contenidos', 'Blogger', '#name=["\']generator["\'] content=["\']blogger|content=["\']blogger["\'] name#i'],
        ['Gestor de contenidos', 'Ghost', '#name="generator" content="Ghost#i'],
        ['Framework', 'Next.js', '#/_next/static/#'],
        ['Framework', 'Nuxt', '#/_nuxt/|id="__nuxt"#'],
        ['Framework', 'Astro', '#<astro-island|name="generator" content="Astro#i'],
        ['Framework', 'Gatsby', '#id="___gatsby"#'],
        ['Framework', 'Angular', '#\sng-version="#'],
        ['Framework', 'SvelteKit', '#data-sveltekit-|/_app/immutable/#'],
        ['Framework', 'Inertia', '#<div[^>]+id="app"[^>]+data-page=#'],
        ['Framework', 'Vite', '#<script type="module"[^>]+src="[^"]*/assets/index-[\w-]{8}\.js"#'],
        ['Diseño', 'Bootstrap', '#bootstrap(\.bundle)?(\.min)?\.(css|js)#i'],
        ['Diseño', 'Tailwind CSS', '#cdn\.tailwindcss\.com|--tw-ring-|class="[^"]*\b(?:max-w-\d?xl|px-\d)\b[^"]*\b(?:text-(?:sm|lg|xl)|mx-auto)\b#'],
        ['Biblioteca', 'jQuery', '#jquery[.-][\d.]*(min\.|slim\.)*js#i'],
        ['Medición', 'Google Tag Manager o Analytics', '#googletagmanager\.com|google-analytics\.com#i'],
        ['Medición', 'Meta Pixel', '#connect\.facebook\.net/[^"\']+/fbevents\.js#i'],
        ['Medición', 'Hotjar', '#static\.hotjar\.com#i'],
        ['Medición', 'Microsoft Clarity', '#clarity\.ms#i'],
    ];

    private const SERVERS = ['cloudflare' => 'Cloudflare', 'vercel' => 'Vercel', 'netlify' => 'Netlify', 'litespeed' => 'LiteSpeed', 'nginx' => 'nginx', 'apache' => 'Apache', 'github.com' => 'GitHub Pages', 'hcdn' => 'Hostinger CDN'];

    public function analyze(string $url): array
    {
        $normalized = $this->normalizeUrl($url);
        if (! $normalized) {
            throw new \InvalidArgumentException('URL inválida.');
        }

        [$html, $usedFallback] = $this->readPage($normalized, 'Toolsbox-AI-Detector/1.0');
        if ($usedFallback) {
            $html = $this->readerToHtml($html);
        }
        $finalUrl = (string) ($this->pageResponse?->effectiveUri() ?? '') ?: $normalized;
        $doc = $this->loadDocument($html);
        $xpath = new DOMXPath($doc);
        $text = $this->visibleText($doc, preferMain: true);
        $builders = $this->detectBuilders($xpath, $html, $finalUrl);
        $signals = $this->detectDeclarations($xpath);

        return [
            'url' => $normalized,
            'final_url' => $finalUrl,
            'domain' => parse_url($finalUrl, PHP_URL_HOST) ?: '',
            'used_fallback' => $usedFallback,
            'verdict' => $this->verdict($builders, $signals, $usedFallback),
            'builder_matches' => $builders,
            'meta_signals' => $signals,
            'technologies' => $usedFallback ? [] : $this->detectTechnologies($html),
            'generator' => $this->metaContent($xpath, 'generator'),
            'text' => Str::limit($text, 20000, ''),
        ];
    }

    private function detectBuilders(DOMXPath $xpath, string $html, string $url): array
    {
        $generator = strtolower($this->metaContent($xpath, 'generator') ?? '');
        $hosts = array_filter([strtolower((string) parse_url($url, PHP_URL_HOST))]);
        foreach ($xpath->query('//script/@src|//link/@href|//img/@src') as $attribute) {
            $hosts[] = strtolower((string) parse_url(trim($attribute->nodeValue), PHP_URL_HOST));
        }
        $hosts = array_unique(array_filter($hosts));

        $matches = [];
        foreach (self::BUILDERS as [$name, $kind, $generators, $domains, $markers]) {
            $found = [];
            foreach ($generators as $marker) {
                if (preg_match('/(?<![a-z0-9])'.preg_quote($marker, '/').'(?![a-z0-9])/', $generator)) {
                    $found[] = "La etiqueta generator dice «{$marker}»";
                    break;
                }
            }
            foreach ($domains as $domain) {
                foreach ($hosts as $host) {
                    if ($host === $domain || str_ends_with($host, ".{$domain}")) {
                        $found[] = "Usa recursos o dominio de {$domain}";
                        break;
                    }
                }
            }
            foreach ($markers as $marker) {
                if (stripos($html, $marker) !== false) {
                    $found[] = "El código contiene {$marker}";
                }
            }
            if ($found) {
                $matches[] = ['name' => $name, 'kind' => $kind, 'markers' => $found];
            }
        }

        return $matches;
    }

    /** Páginas que lo dicen expresamente en sus metaetiquetas. */
    private function detectDeclarations(DOMXPath $xpath): array
    {
        $signals = [];
        foreach ($xpath->query('//meta[@content]') as $meta) {
            $name = $meta->getAttribute('name') ?: $meta->getAttribute('property');
            // La descripción de una página puede hablar de IA sin estar hecha con ella.
            if (preg_match('/description|title|keywords/i', $name)) {
                continue;
            }
            $content = $meta->getAttribute('content');
            if (preg_match('/\bai[-_ ]?(generated|built|builder)\b|\bgenerated (by|with) ai\b/i', "{$name} {$content}")) {
                $signals[] = ['label' => 'La página lo declara', 'value' => Str::limit(trim("{$name}: {$content}", ': '), 200)];
            }
        }

        return array_slice($signals, 0, 4);
    }

    private function detectTechnologies(string $html): array
    {
        $found = [];
        foreach (self::TECHNOLOGIES as [$group, $name, $pattern]) {
            if (preg_match($pattern, $html)) {
                $found[] = ['group' => $group, 'name' => $name];
            }
        }
        $headers = strtolower(implode(' ', [$this->pageResponse?->header('Server'), $this->pageResponse?->header('X-Powered-By'), $this->pageResponse?->header('X-Vercel-Id') ? 'vercel' : '']));
        foreach (self::SERVERS as $marker => $name) {
            if (str_contains($headers, $marker)) {
                $found[] = ['group' => 'Servidor', 'name' => $name];
            }
        }
        if (preg_match('#php/(\d+)#', $headers, $match)) {
            $found[] = ['group' => 'Lenguaje', 'name' => "PHP {$match[1]}"];
        }

        return $found;
    }

    /** Conclusión basada en pruebas, no en un porcentaje: no existe una medida fiable de «cuánta IA» hay. */
    private function verdict(array $builders, array $signals, bool $usedFallback): string
    {
        $kinds = array_column($builders, 'kind');

        return match (true) {
            $signals !== [] || in_array('ai', $kinds, true) => 'evidence',
            in_array('optional', $kinds, true) => 'possible',
            $usedFallback => 'unknown',
            default => 'none',
        };
    }

    private function metaContent(DOMXPath $xpath, string $name): ?string
    {
        foreach ($xpath->query('//meta[@name][@content]') as $meta) {
            if (strtolower($meta->getAttribute('name')) === $name) {
                return trim($meta->getAttribute('content')) ?: null;
            }
        }

        return null;
    }
}
