<?php

namespace App\Services;

use App\Services\Concerns\ReadsWebPages;
use DOMDocument;
use DOMElement;
use DOMXPath;

class HeadingStructureAnalyzerService
{
    use ReadsWebPages;

    private const GENERIC = ['inicio', 'home', 'bienvenido', 'bienvenidos', 'welcome', 'contenido', 'menu', 'menú', 'titulo', 'título', 'untitled', 'sin titulo', 'sin título', 'leer mas', 'leer más', 'read more'];

    /** @param  ?string  $html  código pegado por el usuario; con él no se visita ninguna página */
    public function analyze(string $url, ?string $html = null): array
    {
        $source = 'html';
        $normalized = '';
        if ($html === null) {
            $normalized = $this->normalizeUrl($url);
            if (! $normalized) {
                throw new \InvalidArgumentException('URL inválida.');
            }
            [$html, $fromReader] = $this->readPage($normalized, 'Toolsbox-SEO-Headings/1.0');
            $source = $fromReader ? 'reader' : 'direct';
            if ($fromReader) {
                $html = $this->readerToHtml($html);
            }
        }

        $doc = $this->loadDocument($html);
        $headings = $this->withIssues($this->extractHeadings($doc));
        $counts = [];
        for ($level = 1; $level <= 6; $level++) {
            $counts["h{$level}"] = count(array_filter($headings, fn ($heading) => $heading['level'] === $level));
        }
        $checks = $this->checks($headings, $counts);

        return [
            'url' => $normalized,
            'domain' => parse_url($normalized, PHP_URL_HOST) ?: '',
            'source' => $source,
            'used_fallback' => $source === 'reader',
            'title' => trim(preg_replace('/\s+/u', ' ', (new DOMXPath($doc))->query('//head/title')->item(0)?->textContent ?? '')),
            'headings' => $headings,
            'counts' => $counts,
            'checks' => $checks,
            'score' => $this->score($checks),
        ];
    }

    private function extractHeadings(DOMDocument $doc): array
    {
        $xpath = new DOMXPath($doc);
        $headings = [];
        foreach ($xpath->query('//h1|//h2|//h3|//h4|//h5|//h6') as $index => $node) {
            $text = trim(preg_replace('/\s+/u', ' ', $node->textContent));
            $fromImage = false;
            if ($text === '') {
                // Un logo dentro del H1 aporta su texto alternativo.
                $alternative = $xpath->query('.//img/@alt', $node)->item(0)?->nodeValue ?? '';
                $text = trim($alternative !== '' ? $alternative : $node->getAttribute('aria-label'));
                $fromImage = $text !== '';
            }
            $headings[] = [
                'position' => $index + 1,
                'level' => (int) $node->nodeName[1],
                'text' => $text,
                'from_image' => $fromImage,
                'area' => $this->area($node),
            ];
        }

        return $headings;
    }

    private function area(DOMElement $node): string
    {
        for ($parent = $node->parentNode; $parent instanceof DOMElement; $parent = $parent->parentNode) {
            // <header> dentro de un artículo pertenece al contenido, no a la cabecera del sitio.
            if (in_array($parent->nodeName, ['main', 'article', 'section'], true)) {
                return 'content';
            }
            if (in_array($parent->nodeName, ['nav', 'header', 'footer', 'aside'], true)) {
                return $parent->nodeName;
            }
        }

        return 'content';
    }

    private function withIssues(array $headings): array
    {
        $texts = array_count_values(array_filter(array_map(fn ($heading) => mb_strtolower($heading['text']), $headings)));
        $previous = null;
        $h1 = 0;
        foreach ($headings as &$heading) {
            $text = $heading['text'];
            $issues = [];
            if ($text === '') {
                $issues[] = 'Vacío: complétalo o elimínalo';
            }
            if ($previous === null && $heading['level'] !== 1) {
                $issues[] = 'La página empieza con un H'.$heading['level'].' en lugar de un H1';
            } elseif ($previous !== null && $heading['level'] - $previous > 1) {
                $issues[] = "Salta de H{$previous} a H{$heading['level']}: usa H".($previous + 1);
            }
            if ($heading['level'] === 1 && ++$h1 > 1) {
                $issues[] = 'Otro H1: conviértelo en H2 o déjalo como texto normal';
            }
            if ($text !== '' && $texts[mb_strtolower($text)] > 1) {
                $issues[] = 'Texto repetido en '.$texts[mb_strtolower($text)].' encabezados';
            }
            if (mb_strlen($text) > ($heading['level'] === 1 ? 80 : 120)) {
                $issues[] = 'Muy largo ('.mb_strlen($text).' caracteres)';
            }
            if (in_array(trim(mb_strtolower($text), " \t.!¡?¿:"), self::GENERIC, true)) {
                $issues[] = 'Demasiado genérico: di de qué trata la sección';
            }
            $heading['issues'] = $issues;
            $previous = $heading['level'];
        }
        unset($heading);

        return $headings;
    }

    private function checks(array $headings, array $counts): array
    {
        $checks = [];
        $add = function (string $label, bool $ok, string $detail, string $advice, float $weight) use (&$checks) {
            $checks[] = ['label' => $label, 'ok' => $ok, 'detail' => $detail, 'advice' => $ok ? '' : $advice, 'weight' => $weight];
        };
        $withIssue = fn (string $start) => count(array_filter($headings, fn ($heading) => array_filter($heading['issues'], fn ($issue) => str_starts_with($issue, $start))));
        $total = count($headings);
        $h1 = $counts['h1'];

        $add('Un solo H1', $h1 === 1, $h1 === 0 ? 'La página no tiene H1' : "{$h1} H1", $h1 ? 'Deja un único H1 con el tema principal.' : 'Añade un H1 que diga de qué trata la página.', 3);
        if ($total === 0) {
            return $checks;
        }
        $add('Empieza por el H1', $headings[0]['level'] === 1, "El primero es un H{$headings[0]['level']}", 'Coloca el H1 antes de los demás encabezados. No afecta mucho a Google, pero ayuda a quien navega con lector de pantalla.', 1);
        $jumps = $withIssue('Salta');
        $add('Sin saltos de nivel', $jumps === 0, $jumps ? $jumps.($jumps === 1 ? ' salto' : ' saltos') : 'Jerarquía continua', 'Baja de uno en uno: H2, H3, H4.', 1.5);
        $add('Secciones con H2', $counts['h2'] > 0, "{$counts['h2']} H2", 'Divide el contenido en secciones principales con H2.', 1.5);
        $empty = $withIssue('Vacío');
        $add('Todos tienen texto', $empty === 0, $empty ? $empty.($empty === 1 ? ' vacío' : ' vacíos') : 'Ninguno vacío', 'Elimina los encabezados vacíos; suelen venir de la plantilla.', 1.5);
        $repeated = $withIssue('Texto repetido');
        $add('Sin textos repetidos', $repeated === 0, $repeated ? "{$repeated} repetidos" : 'Todos distintos', 'Da a cada sección un título propio.', 1);
        $generic = $withIssue('Demasiado genérico');
        $add('Textos descriptivos', $generic === 0, $generic ? $generic.($generic === 1 ? ' genérico' : ' genéricos') : 'Ninguno genérico', 'Cambia títulos como «Inicio» o «Bienvenidos» por el tema real.', 1);
        $long = $withIssue('Muy largo');
        $add('Longitud razonable', $long === 0, $long ? $long.($long === 1 ? ' muy largo' : ' muy largos') : 'Ninguno demasiado largo', 'Resume la idea y deja el detalle para el párrafo.', 0.5);

        return $checks;
    }

    private function score(array $checks): int
    {
        $total = array_sum(array_column($checks, 'weight'));

        return (int) round(array_sum(array_column(array_filter($checks, fn ($check) => $check['ok']), 'weight')) / $total * 100);
    }
}
