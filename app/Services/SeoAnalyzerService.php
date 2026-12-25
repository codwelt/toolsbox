<?php

namespace App\Services;

use App\Services\Concerns\ReadsWebPages;
use App\Support\RobotsTxt;
use DOMDocument;
use DOMElement;
use DOMXPath;
use GuzzleHttp\Psr7\Uri;
use GuzzleHttp\Psr7\UriResolver;
use Illuminate\Support\Str;

class SeoAnalyzerService
{
    use ReadsWebPages;

    private const AI_BOTS = [
        'GPTBot' => 'ChatGPT (entrenamiento)',
        'OAI-SearchBot' => 'ChatGPT (búsqueda)',
        'ClaudeBot' => 'Claude',
        'PerplexityBot' => 'Perplexity',
        'Google-Extended' => 'Gemini',
    ];

    private array $checks = [];

    /** @param  ?string  $html  código pegado por el usuario; con él no se visita ninguna página */
    public function analyze(string $url, ?string $html = null, ?string $keyword = null): array
    {
        $this->checks = [];
        $source = 'html';
        $normalized = trim($url) === '' && $html !== null ? '' : $this->normalizeUrl($url);
        if ($normalized === null) {
            throw new \InvalidArgumentException('URL inválida.');
        }

        if ($html === null) {
            [$html, $fromReader] = $this->readPage($normalized, 'Toolsbox-SEO-Checker/1.0');
            $source = $fromReader ? 'reader' : 'direct';
            if ($fromReader) {
                $html = $this->readerToHtml($html);
            }
        }

        $finalUrl = (string) ($this->pageResponse?->effectiveUri() ?? '') ?: $normalized;
        $doc = $this->loadDocument($html);
        $xpath = new DOMXPath($doc);
        $keyword = trim((string) $keyword);

        $page = [
            'url' => $normalized,
            'final_url' => $finalUrl,
            'domain' => (string) (parse_url($finalUrl, PHP_URL_HOST) ?: ''),
            'source' => $source,
            'used_fallback' => $source === 'reader',
            'html_bytes' => $source === 'reader' ? null : strlen($html),
            'response_ms' => $source === 'direct' ? $this->pageMilliseconds : null,
            ...$this->readMeta($doc, $xpath, $finalUrl),
            'headings' => $this->readHeadings($xpath),
            'images' => $this->readImages($xpath, $finalUrl),
            'links' => $this->readLinks($xpath, $finalUrl),
            ...$this->readStructuredData($xpath),
        ];
        $text = $this->visibleText($doc);
        $page['word_count'] = preg_match_all('/[\p{L}\p{N}]+/u', $text);
        $page['h1s'] = $this->headingTexts($page['headings'], 1);
        $page['h2s'] = $this->headingTexts($page['headings'], 2);
        $page['images_count'] = $page['images']['total'];
        $page += $source === 'html' ? ['robots_txt' => null, 'sitemap' => null, 'llms_txt' => null] : $this->readSiteFiles($finalUrl);
        $page['keyword'] = $keyword === '' ? null : $this->readKeyword($keyword, $page, $text, $finalUrl);

        $this->checkIndexing($page);
        $this->checkContent($page);
        $this->checkSharing($page);
        $this->checkTechnical($page);
        $this->checkKeyword($page['keyword']);

        return [...$page, 'checks' => $this->checks, 'score' => $this->score()];
    }

    // -------------------- LECTURA --------------------

    private function readMeta(DOMDocument $doc, DOMXPath $xpath, string $baseUrl): array
    {
        $canonicals = $this->linkHrefs($xpath, 'canonical');
        $header = strtolower((string) $this->pageResponse?->header('X-Robots-Tag'));
        $charset = $xpath->query('//meta[@charset]')->item(0)?->getAttribute('charset')
            ?: (preg_match('/charset\s*=\s*["\']?([\w-]+)/i', $this->pageResponse?->header('Content-Type').' '.$this->meta($xpath, 'content-type', 'http-equiv'), $match) ? $match[1] : '');
        $hreflangs = [];
        foreach ($xpath->query('//link[@hreflang]') as $link) {
            $hreflangs[] = strtolower($link->getAttribute('hreflang'));
        }
        $icon = $xpath->query("//link[contains(concat(' ', translate(@rel, 'ICON', 'icon'), ' '), ' icon ')]")->item(0)?->getAttribute('href') ?: '';
        $tags = fn (string $prefix, string $attribute, array $names) => collect($names)
            ->mapWithKeys(fn ($name) => [$name => $this->meta($xpath, "{$prefix}:{$name}", $attribute) ?: $this->meta($xpath, "{$prefix}:{$name}", $attribute === 'name' ? 'property' : 'name')])
            ->all();
        $og = $tags('og', 'property', ['title', 'description', 'image', 'type', 'site_name', 'url']);
        $og['image'] = $og['image'] === '' ? '' : $this->absolute($og['image'], $baseUrl);

        return [
            'title' => $this->clean($xpath->query('//head/title | //title[not(ancestor::*[local-name()="svg"])]')->item(0)?->textContent ?? ''),
            'description' => $this->clean($this->meta($xpath, 'description')),
            'canonical' => $canonicals === [] ? '' : $this->absolute($canonicals[0], $baseUrl),
            'canonicals_count' => count($canonicals),
            'robots' => strtolower($this->meta($xpath, 'robots') ?: $this->meta($xpath, 'googlebot')),
            'x_robots_tag' => $header,
            'lang' => strtolower($xpath->query('//html')->item(0)?->getAttribute('lang') ?? ''),
            'hreflangs' => array_values(array_unique(array_filter($hreflangs))),
            'viewport' => $this->meta($xpath, 'viewport'),
            'charset' => strtolower($charset),
            'favicon' => $icon === '' ? '' : $this->absolute($icon, $baseUrl),
            'og' => $og,
            'twitter' => $tags('twitter', 'name', ['card', 'title', 'description', 'image']),
        ];
    }

    /** @return list<array{level: int, text: string}> */
    private function readHeadings(DOMXPath $xpath): array
    {
        $headings = [];
        foreach ($xpath->query('//h1|//h2|//h3|//h4|//h5|//h6') as $node) {
            $headings[] = ['level' => (int) $node->nodeName[1], 'text' => $this->clean($node->textContent)];
        }

        return $headings;
    }

    private function readImages(DOMXPath $xpath, string $baseUrl): array
    {
        $missing = [];
        $unsized = 0;
        $insecure = 0;
        $nodes = $xpath->query('//body//img');
        foreach ($nodes as $image) {
            $src = $image->getAttribute('src') ?: $image->getAttribute('data-src');
            // alt="" es correcto en imágenes decorativas; el problema es que falte el atributo.
            if (! $image->hasAttribute('alt')) {
                $missing[] = Str::limit(Str::startsWith($src, 'data:') ? 'imagen incrustada' : ($src === '' ? 'imagen sin src' : $this->absolute($src, $baseUrl)), 200);
            }
            if (! $image->hasAttribute('width') || ! $image->hasAttribute('height')) {
                $unsized++;
            }
            if (str_starts_with(strtolower($src), 'http://')) {
                $insecure++;
            }
        }

        return ['total' => $nodes->length, 'without_alt' => count($missing), 'without_size' => $unsized, 'insecure' => $insecure, 'samples' => array_slice($missing, 0, 10)];
    }

    private function readLinks(DOMXPath $xpath, string $baseUrl): array
    {
        $host = fn (string $url) => preg_replace('/^www\./', '', strtolower((string) parse_url($url, PHP_URL_HOST)));
        $own = $host($baseUrl);
        $links = ['internal' => 0, 'external' => 0, 'nofollow' => 0, 'without_text' => 0];
        foreach ($xpath->query('//body//a[@href]') as $link) {
            $href = trim($link->getAttribute('href'));
            if ($href === '' || preg_match('/^(#|(?!https?:)[a-z][a-z0-9+.-]*:)/i', $href)) {
                continue;
            }
            $target = $host($this->absolute($href, $baseUrl));
            $links[$target === '' || $target === $own ? 'internal' : 'external']++;
            if (preg_match('/\bnofollow\b/i', $link->getAttribute('rel'))) {
                $links['nofollow']++;
            }
            if ($this->clean($link->textContent) === '' && ! $link->hasAttribute('aria-label') && ! $link->hasAttribute('title')
                && $xpath->query('.//img[@alt!=""] | .//*[local-name()="title"]', $link)->length === 0) {
                $links['without_text']++;
            }
        }

        return $links;
    }

    private function readStructuredData(DOMXPath $xpath): array
    {
        $types = [];
        $errors = 0;
        foreach ($xpath->query("//script[contains(translate(@type, 'LDJSON', 'ldjson'), 'ld+json')]") as $script) {
            $data = json_decode(trim($script->textContent), true);
            if ($data === null) {
                $errors++;
            } else {
                $this->collectTypes($data, $types);
            }
        }
        foreach ($xpath->query('//*[@itemtype]') as $node) {
            $types[] = Str::afterLast(rtrim($node->getAttribute('itemtype'), '/'), '/');
        }

        return ['structured_data_types' => array_values(array_unique(array_filter($types))), 'structured_data_errors' => $errors];
    }

    private function collectTypes(mixed $value, array &$types): void
    {
        if (! is_array($value)) {
            return;
        }
        foreach ((array) ($value['@type'] ?? []) as $type) {
            if (is_string($type)) {
                $types[] = $type;
            }
        }
        foreach ($value as $child) {
            $this->collectTypes($child, $types);
        }
    }

    private function readSiteFiles(string $url): array
    {
        $origin = parse_url($url, PHP_URL_SCHEME).'://'.parse_url($url, PHP_URL_HOST);
        $path = (parse_url($url, PHP_URL_PATH) ?: '/').(($query = parse_url($url, PHP_URL_QUERY)) ? "?{$query}" : '');

        [$status, $body] = $this->fetch("{$origin}/robots.txt");
        $exists = $status === 200 && ! str_starts_with(ltrim(strtolower($body)), '<');
        $robots = new RobotsTxt($exists ? $body : '');
        $robotsInfo = [
            'url' => "{$origin}/robots.txt",
            'status' => $status,
            'exists' => $exists,
            'allows_google' => $robots->allows('Googlebot', $path),
            'ai_bots' => collect(self::AI_BOTS)->map(fn ($label, $agent) => ['agent' => $agent, 'label' => $label, 'allowed' => $robots->allows($agent, $path)])->values()->all(),
        ];

        $sitemap = ['url' => null, 'status' => null, 'urls_count' => 0, 'is_index' => false, 'last_lastmod' => null];
        $candidates = $robots->sitemaps ? [$this->absolute($robots->sitemaps[0], $url)] : ["{$origin}/sitemap.xml", "{$origin}/sitemap_index.xml"];
        foreach ($candidates as $candidate) {
            $info = $this->readSitemap($candidate);
            if ($info !== null) {
                $sitemap = $info;
                break;
            }
            if ($robots->sitemaps) {
                $sitemap['url'] = $candidate;
            }
        }
        [$llmsStatus, $llmsBody] = $this->fetch("{$origin}/llms.txt", 4);

        return [
            'robots_txt' => $robotsInfo,
            'sitemap' => $sitemap,
            'llms_txt' => $llmsStatus === 200 && trim($llmsBody) !== '' && ! str_starts_with(ltrim(strtolower($llmsBody)), '<'),
        ];
    }

    private function readSitemap(string $url): ?array
    {
        [$status, $body] = $this->fetch($url, 8);
        if ($status !== 200) {
            return null;
        }
        if (str_starts_with($body, "\x1f\x8b")) {
            // Con límite: un archivo comprimido pequeño puede ocupar gigas al abrirlo.
            $body = (string) @gzdecode($body, 50 * 1024 * 1024);
        }
        $previous = libxml_use_internal_errors(true);
        $xml = simplexml_load_string($body, options: LIBXML_NONET);
        libxml_clear_errors();
        libxml_use_internal_errors($previous);
        if ($xml === false || ! in_array($xml->getName(), ['urlset', 'sitemapindex'], true)) {
            return null;
        }
        $isIndex = $xml->getName() === 'sitemapindex';
        $dates = [];
        $count = 0;
        foreach ($isIndex ? $xml->sitemap : $xml->url as $entry) {
            $count++;
            if ((string) $entry->lastmod !== '') {
                $dates[] = (string) $entry->lastmod;
            }
        }

        return ['url' => $url, 'status' => $status, 'urls_count' => $count, 'is_index' => $isIndex, 'last_lastmod' => $dates ? max($dates) : null];
    }

    /** @return array{0: ?int, 1: string} */
    private function fetch(string $url, int $timeout = 6): array
    {
        try {
            $response = app(SafeHttpClient::class)->get($url, ['User-Agent' => 'Toolsbox-SEO-Checker/1.0'], $timeout);

            return [$response->status(), $response->body()];
        } catch (\Throwable) {
            return [null, ''];
        }
    }

    private function readKeyword(string $keyword, array $page, string $text, string $url): array
    {
        $needle = $this->fold($keyword);
        $has = fn (string $value) => $needle !== '' && str_contains(' '.$this->fold($value).' ', " {$needle} ");
        $folded = $this->fold($text);
        $words = $folded === '' ? [] : explode(' ', $folded);
        $count = $needle === '' ? 0 : preg_match_all('/(?<!\S)'.preg_quote($needle, '/').'(?!\S)/u', $folded);

        return [
            'text' => $keyword,
            'count' => $count,
            'density' => $words ? round($count * count(explode(' ', $needle)) / count($words) * 100, 1) : 0,
            'in_title' => $has($page['title']),
            'in_description' => $has($page['description']),
            'in_h1' => $has(implode(' ', $page['h1s'])),
            'in_subheadings' => $has(implode(' | ', array_column(array_filter($page['headings'], fn ($heading) => $heading['level'] > 1), 'text'))),
            'in_url' => $url === '' ? null : $has(rawurldecode((string) parse_url($url, PHP_URL_PATH)).' '.parse_url($url, PHP_URL_HOST)),
            'in_opening' => $has(implode(' ', array_slice($words, 0, 150))),
        ];
    }

    // -------------------- REVISIONES --------------------

    /** @param  'ok'|'warn'|'fail'|'info'|'skip'  $status  info y skip no cuentan para el puntaje */
    private function add(string $group, string $label, string $status, string $detail, string $advice = '', float $weight = 1): void
    {
        $this->checks[] = [
            'group' => $group, 'label' => $label, 'status' => $status, 'ok' => $status === 'ok',
            'detail' => Str::limit($detail, 400), 'advice' => in_array($status, ['ok', 'skip'], true) ? '' : $advice, 'weight' => $weight,
        ];
    }

    private function checkIndexing(array $page): void
    {
        $group = 'Indexación';
        $onlyText = $page['source'] === 'reader';
        $skip = 'El sitio bloqueó la lectura directa: este dato no se pudo comprobar.';

        $directives = trim($page['robots'].' '.$page['x_robots_tag']);
        $blocked = preg_match('/\b(noindex|none)\b/', $directives) === 1;
        $this->add($group, 'Permite aparecer en buscadores', $onlyText ? 'skip' : ($blocked ? 'fail' : 'ok'), $onlyText ? $skip : ($blocked ? "Tiene la instrucción: {$directives}" : ($directives ?: 'Sin restricciones')), 'Quita «noindex» de la meta robots o de la cabecera X-Robots-Tag si quieres que la página aparezca en Google.', 3);

        if ($page['robots_txt']) {
            $robots = $page['robots_txt'];
            $this->add($group, 'robots.txt deja pasar a Google', $robots['allows_google'] ? 'ok' : 'fail', $robots['exists'] ? $robots['url'] : 'No hay robots.txt: se permite todo', 'Una regla Disallow impide a Googlebot leer esta página. Ajústala en robots.txt.', 3);
            $closed = array_column(array_filter($robots['ai_bots'], fn ($bot) => ! $bot['allowed']), 'label');
            $this->add($group, 'Acceso de asistentes de IA', 'info', $closed ? 'Bloqueados: '.implode(', ', $closed) : 'ChatGPT, Claude, Perplexity y Gemini pueden leer la página', $closed ? 'Es una decisión tuya: si los bloqueas, es más difícil que citen tu página.' : '');
            $sitemap = $page['sitemap'];
            $this->add($group, 'Sitemap', $sitemap['status'] ? 'ok' : 'warn', $sitemap['status'] ? "{$sitemap['url']} ({$sitemap['urls_count']} ".($sitemap['is_index'] ? 'sitemaps' : 'URL').')' : ($sitemap['url'] ? "No se pudo leer {$sitemap['url']}" : 'No encontramos un sitemap'), 'Publica un sitemap.xml y decláralo en robots.txt con la línea «Sitemap: …».', 1);
        }

        if ($onlyText) {
            $this->add($group, 'URL canónica', 'skip', $skip);
        } elseif ($page['canonicals_count'] > 1) {
            $this->add($group, 'URL canónica', 'fail', "Hay {$page['canonicals_count']} etiquetas canonical", 'Deja una sola: con varias, Google puede ignorarlas todas.', 2);
        } elseif ($page['canonical'] === '') {
            $this->add($group, 'URL canónica', 'warn', 'Sin canonical', 'Añade <link rel="canonical"> con la dirección definitiva de la página.', 2);
        } else {
            $same = $page['final_url'] === '' || $this->comparable($page['canonical']) === $this->comparable($page['final_url']);
            $this->add($group, 'URL canónica', $same ? 'ok' : 'warn', $page['canonical'], 'La canónica apunta a otra dirección, así que Google mostrará esa en lugar de esta. Déjala solo si es a propósito.', 2);
        }

        if ($page['url'] !== '') {
            $https = str_starts_with($page['final_url'], 'https://');
            $this->add($group, 'Conexión segura (HTTPS)', $https ? 'ok' : 'fail', $page['final_url'], 'Instala un certificado y redirige HTTP a HTTPS.', 2);
        }
        if ($page['source'] === 'direct' && $this->comparable($page['url'], true) !== $this->comparable($page['final_url'], true)) {
            $this->add($group, 'Redirección', 'info', "{$page['url']} lleva a {$page['final_url']}", 'Enlaza directamente a la dirección final.');
        }
    }

    private function checkContent(array $page): void
    {
        $group = 'Contenido';
        $onlyText = $page['source'] === 'reader';
        $length = mb_strlen($page['title']);
        $this->add($group, 'Título', $length === 0 ? 'fail' : ($length >= 30 && $length <= 60 ? 'ok' : 'warn'), $length ? "{$page['title']} ({$length} " . ($length === 1 ? 'carácter' : 'caracteres') . ')' : 'Sin título', $length > 60 ? 'Google suele cortarlo hacia los 60 caracteres: pon lo importante al principio.' : 'Usa entre 30 y 60 caracteres que describan esta página y no todo el sitio.', 3);

        $length = mb_strlen($page['description']);
        $this->add($group, 'Meta descripción', $onlyText ? 'skip' : ($length === 0 ? 'fail' : ($length >= 70 && $length <= 160 ? 'ok' : 'warn')), $onlyText ? 'El sitio bloqueó la lectura directa: este dato no se pudo comprobar.' : ($length ? "{$page['description']} ({$length} " . ($length === 1 ? 'carácter' : 'caracteres') . ')' : 'Sin meta descripción'), $length > 160 ? 'Google suele cortarla hacia los 155 caracteres.' : 'Resume en 70 a 160 caracteres qué encontrará quien entre.', 2);

        $h1 = count($page['h1s']);
        $this->add($group, 'Encabezado H1', $h1 === 1 ? 'ok' : ($h1 === 0 ? 'fail' : 'warn'), $h1 ? implode(' | ', $page['h1s']) : 'Sin H1', $h1 ? 'Deja un solo H1 con el tema principal y usa H2 para las secciones.' : 'Añade un H1 que diga de qué trata la página.', 2);

        $h2 = count($page['h2s']);
        $this->add($group, 'Subtítulos H2', $h2 ? 'ok' : 'warn', $h2 ? "{$h2}: ".implode(' | ', array_slice($page['h2s'], 0, 4)) : 'Sin H2', 'Divide el contenido en secciones con H2 descriptivos.', 1);

        $jumps = [];
        $previous = null;
        foreach ($page['headings'] as ['level' => $level]) {
            if ($previous !== null && $level - $previous > 1) {
                $jumps[] = "H{$previous} → H{$level}";
            }
            $previous = $level;
        }
        if ($page['headings']) {
            $this->add($group, 'Orden de los encabezados', $jumps ? 'warn' : 'ok', $jumps ? implode(', ', array_unique($jumps)) : 'Sin saltos de nivel', 'Evita pasar, por ejemplo, de H2 a H4.', 0.5);
        }

        $words = $page['word_count'];
        $this->add($group, 'Cantidad de texto', $words >= 150 ? 'ok' : ($words < 30 ? 'fail' : 'warn'), $this->count($words, 'palabra', 'palabras').' en el HTML', 'Hay poco texto en el HTML. Si la página se construye con JavaScript, valora entregarla ya renderizada; si no, amplía la información útil.', 1.5);

        $images = $page['images'];
        if ($onlyText) {
            $this->add($group, 'Texto alternativo de las imágenes', 'skip', 'El sitio bloqueó la lectura directa: este dato no se pudo comprobar.');
        } elseif ($images['total']) {
            $missing = $images['without_alt'];
            $this->add($group, 'Texto alternativo de las imágenes', $missing === 0 ? 'ok' : ($missing / $images['total'] > 0.5 ? 'fail' : 'warn'), $missing ? "{$missing} de {$images['total']} sin atributo alt" : $this->count($images['total'], 'imagen', 'imágenes').' con alt', 'Describe cada imagen en su atributo alt; en las decorativas déjalo vacío (alt="").', 1.5);
        }

        if (! $onlyText) {
            $links = $page['links'];
            $this->add($group, 'Enlaces internos', $links['internal'] >= 3 ? 'ok' : 'warn', $this->count($links['internal'], 'interno', 'internos').' y '.$this->count($links['external'], 'externo', 'externos'), 'Enlaza a otras páginas relacionadas de tu sitio.', 1);
            if ($links['without_text']) {
                $this->add($group, 'Enlaces sin texto', 'warn', $this->count($links['without_text'], 'enlace', 'enlaces').' sin indicar a dónde llevan', 'Añade texto, un alt a la imagen o un aria-label.', 0.5);
            }
        }
    }

    private function checkSharing(array $page): void
    {
        $group = 'Redes y datos estructurados';
        if ($page['source'] === 'reader') {
            $this->add($group, 'Open Graph y datos estructurados', 'skip', 'El sitio bloqueó la lectura directa: este dato no se pudo comprobar.');

            return;
        }
        $missing = array_keys(array_filter(array_intersect_key($page['og'], array_flip(['title', 'description', 'image'])), fn ($value) => $value === ''));
        $this->add($group, 'Vista previa en redes (Open Graph)', $missing === [] ? 'ok' : 'warn', $missing === [] ? 'Título, descripción e imagen definidos' : 'Falta: og:'.implode(', og:', $missing), 'Sin estas etiquetas, WhatsApp, Facebook y LinkedIn eligen el texto y la imagen por su cuenta. Usa una imagen de 1200 × 630 px.', 1.5);
        $this->add($group, 'Tarjeta de X', $page['twitter']['card'] ? 'ok' : 'warn', $page['twitter']['card'] ?: 'Sin twitter:card', 'Añade <meta name="twitter:card" content="summary_large_image">.', 0.5);

        $types = $page['structured_data_types'];
        $errors = $page['structured_data_errors'];
        $this->add($group, 'Datos estructurados', $errors ? 'fail' : ($types ? 'ok' : 'warn'), $errors ? $this->count($errors, 'bloque JSON-LD', 'bloques JSON-LD').' con errores de sintaxis' : ($types ? implode(', ', array_slice($types, 0, 8)) : 'No se encontraron'), $errors ? 'Corrige el JSON: los buscadores ignoran los bloques que no se pueden leer.' : 'Añade JSON-LD según el tipo de página: Article, Product, FAQPage, LocalBusiness…', 1);
        if ($page['llms_txt'] !== null) {
            $this->add($group, 'Archivo llms.txt', 'info', $page['llms_txt'] ? 'Publicado' : 'No existe', $page['llms_txt'] ? '' : 'Es opcional: una propuesta para resumir el sitio a los asistentes de IA. Google no lo usa.');
        }
    }

    private function checkTechnical(array $page): void
    {
        if ($page['source'] === 'reader') {
            return;
        }
        $group = 'Técnico';
        $this->add($group, 'Adaptación a móviles', str_contains(strtolower($page['viewport']), 'width=device-width') ? 'ok' : 'fail', $page['viewport'] ?: 'Sin meta viewport', 'Añade <meta name="viewport" content="width=device-width, initial-scale=1">.', 2);
        $this->add($group, 'Idioma de la página', $page['lang'] ? 'ok' : 'warn', $page['lang'] ?: 'La etiqueta <html> no tiene lang', 'Indica el idioma, por ejemplo <html lang="es">.', 1);
        $this->add($group, 'Codificación de caracteres', $page['charset'] ? 'ok' : 'warn', $page['charset'] ?: 'No declarada', 'Añade <meta charset="utf-8"> al principio del <head>.', 0.5);
        $this->add($group, 'Favicon', $page['favicon'] ? 'ok' : 'warn', $page['favicon'] ?: 'No declarado', 'Google lo muestra junto al resultado. Decláralo con <link rel="icon">.', 0.5);
        if ($page['images']['insecure'] && str_starts_with($page['final_url'], 'https://')) {
            $this->add($group, 'Contenido mixto', 'warn', $this->count($page['images']['insecure'], 'imagen', 'imágenes').' con dirección http://', 'Cambia sus direcciones a https://.', 1);
        }
        if ($page['images']['without_size']) {
            $this->add($group, 'Tamaño de las imágenes', 'info', $this->count($page['images']['without_size'], 'imagen', 'imágenes').' sin width y height', 'Indicarlos evita que el contenido salte mientras carga (CLS), salvo que ya lo resuelvas con CSS.');
        }
        if ($page['response_ms'] !== null) {
            $slow = $page['response_ms'] > 1500;
            $this->add($group, 'Respuesta del servidor', $slow ? 'warn' : 'ok', number_format($page['response_ms'], 0, ',', '.').' ms desde nuestro servidor', 'Revisa la caché y el alojamiento. Es una sola medición: compruébalo también en PageSpeed Insights.', 1);
        }
        if ($page['hreflangs']) {
            $this->add($group, 'Versiones en otros idiomas', 'info', implode(', ', $page['hreflangs']));
        }
    }

    private function checkKeyword(?array $keyword): void
    {
        if ($keyword === null) {
            return;
        }
        $group = 'Palabra clave';
        $yes = fn (string $label, string $key, string $advice, float $weight) => $keyword[$key] === null ? null
            : $this->add($group, $label, $keyword[$key] ? 'ok' : 'warn', $keyword[$key] ? 'Aparece' : 'No aparece', $advice, $weight);
        $yes('En el título', 'in_title', 'Inclúyela cerca del principio, si suena natural.', 2);
        $yes('En el H1', 'in_h1', 'Usa la palabra o una variante cercana en el encabezado principal.', 1.5);
        $yes('En la meta descripción', 'in_description', 'Google resalta en negrita lo que coincide con la búsqueda.', 0.5);
        $yes('Al comienzo del texto', 'in_opening', 'Deja claro el tema en los primeros párrafos.', 1);
        $yes('En los subtítulos', 'in_subheadings', 'Úsala en algún H2 o H3 si encaja.', 0.5);
        $yes('En la dirección', 'in_url', 'No cambies una URL ya publicada solo por esto; tenlo en cuenta en las nuevas.', 0.5);
        $this->add($group, 'Repeticiones', $keyword['density'] > 4 ? 'warn' : 'info', $this->count($keyword['count'], 'vez', 'veces')." ({$keyword['density']} % del texto)", $keyword['density'] > 4 ? 'Se repite demasiado: usa sinónimos.' : '');
    }

    private function score(): int
    {
        $counted = array_filter($this->checks, fn ($check) => in_array($check['status'], ['ok', 'warn', 'fail'], true));
        $total = array_sum(array_column($counted, 'weight'));
        $points = array_sum(array_map(fn ($check) => $check['weight'] * ['ok' => 1, 'warn' => 0.4, 'fail' => 0][$check['status']], $counted));

        return $total ? (int) round($points / $total * 100) : 0;
    }

    // -------------------- UTILIDADES --------------------

    private function meta(DOMXPath $xpath, string $name, string $attribute = 'name'): string
    {
        foreach ($xpath->query("//meta[@{$attribute}]") as $meta) {
            if ($meta instanceof DOMElement && strtolower(trim($meta->getAttribute($attribute))) === $name) {
                return trim($meta->getAttribute('content'));
            }
        }

        return '';
    }

    /** @return list<string> */
    private function linkHrefs(DOMXPath $xpath, string $rel): array
    {
        $hrefs = [];
        foreach ($xpath->query('//link[@rel][@href]') as $link) {
            if (in_array($rel, preg_split('/\s+/', strtolower($link->getAttribute('rel'))), true)) {
                $hrefs[] = trim($link->getAttribute('href'));
            }
        }

        return $hrefs;
    }

    /** @return list<string> */
    private function headingTexts(array $headings, int $level): array
    {
        return array_values(array_filter(array_column(array_filter($headings, fn ($heading) => $heading['level'] === $level), 'text'), fn ($text) => $text !== ''));
    }

    private function absolute(string $url, string $base): string
    {
        try {
            return $base === '' ? $url : (string) UriResolver::resolve(new Uri($base), new Uri($url));
        } catch (\Throwable) {
            return $url;
        }
    }

    /** Dirección sin detalles que no cambian de página: fragmento, barra final y mayúsculas del dominio. */
    private function comparable(string $url, bool $keepSlash = false): string
    {
        $url = explode('#', $url, 2)[0];
        $parts = parse_url($url) ?: [];
        $path = $parts['path'] ?? '/';

        return strtolower(($parts['scheme'] ?? '').'://'.($parts['host'] ?? '')).($keepSlash && $path !== '/' ? $path : rtrim($path, '/')).(isset($parts['query']) ? "?{$parts['query']}" : '');
    }

    private function count(int $number, string $one, string $many): string
    {
        return $number.' '.($number === 1 ? $one : $many);
    }

    private function clean(string $text): string
    {
        return trim(preg_replace('/\s+/u', ' ', $text) ?? '');
    }

    /** Minúsculas, sin tildes ni signos, para comparar palabras. */
    private function fold(string $text): string
    {
        return trim(preg_replace('/[^\p{L}\p{N}]+/u', ' ', Str::lower(Str::ascii($text))) ?? '');
    }
}
