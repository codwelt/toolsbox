<?php

namespace App\Services;

use App\Services\Concerns\ReadsWebPages;
use DOMDocument;
use DOMXPath;

class HeadingStructureAnalyzerService
{
    use ReadsWebPages;

    public function analyze(string $url): array
    {
        $normalized = $this->normalizeUrl($url);
        if (!$normalized) {
            throw new \InvalidArgumentException('URL inválida.');
        }

        [$html, $usedFallback] = $this->readPage($normalized, 'Toolsbox-SEO-Headings/1.0');
        if ($usedFallback) {
            $html = $this->buildHtmlFromFallback($html);
        }
        $doc = $this->loadDocument($html);

        $headings = $this->extractHeadings($doc);
        $analysis = $this->analyzeHeadings($headings);

        return [
            'url' => $normalized,
            'domain' => parse_url($normalized, PHP_URL_HOST) ?? '',
            'used_fallback' => $usedFallback,
            'headings' => $headings,
            'counts' => $analysis['counts'],
            'checks' => $analysis['checks'],
            'recommendations' => $analysis['recommendations'],
            'score' => $analysis['score'],
            'outline' => $analysis['outline'],
        ];
    }

    /** El lector público devuelve Markdown: se recuperan los encabezados "#". */
    private function buildHtmlFromFallback(string $fallbackText): string
    {
        $html = '';
        foreach (preg_split('/\r?\n/', $fallbackText) ?: [] as $line) {
            if (preg_match('/^(#{1,6})\s+(.+)$/', trim($line), $match)) {
                $level = strlen($match[1]);
                $html .= "<h{$level}>".e($match[2])."</h{$level}>\n";
            }
        }

        return "<html><body>{$html}</body></html>";
    }

    private function extractHeadings(DOMDocument $doc): array
    {
        $xpath = new DOMXPath($doc);
        $nodes = $xpath->query('//*[self::h1 or self::h2 or self::h3 or self::h4 or self::h5 or self::h6]');

        $headings = [];
        $position = 0;
        foreach ($nodes as $node) {
            $position++;
            $tag = strtolower($node->nodeName);
            $level = (int) str_replace('h', '', $tag);
            $text = trim(preg_replace('/\s+/u', ' ', $node->textContent ?? ''));

            $headings[] = [
                'level' => $level,
                'tag' => strtoupper($tag),
                'text' => $text,
                'position' => $position,
            ];
        }

        return $headings;
    }

    private function analyzeHeadings(array $headings): array
    {
        $checks = [];
        $add = function ($label, $ok, $detail, $weight = 1) use (&$checks) {
            $checks[] = ['label' => $label, 'ok' => (bool) $ok, 'detail' => $detail, 'weight' => $weight];
        };

        $counts = [];
        for ($i = 1; $i <= 6; $i++) {
            $counts['h' . $i] = 0;
        }
        foreach ($headings as $heading) {
            $counts['h' . $heading['level']]++;
        }

        $outline = array_map(function ($heading) {
            return [
                'level' => $heading['level'],
                'label' => 'H' . $heading['level'],
                'text' => $heading['text'],
                'position' => $heading['position'],
            ];
        }, $headings);

        $hasHeadings = !empty($headings);
        $add(
            'Encabezados detectados',
            $hasHeadings,
            $hasHeadings ? count($headings) . ' encontrados' : 'No se detectaron H1-H6',
            1.5
        );

        $h1s = array_values(array_filter($headings, fn($h) => $h['level'] === 1));
        $h2s = array_values(array_filter($headings, fn($h) => $h['level'] === 2));
        $emptyHeadings = array_values(array_filter($headings, fn($h) => $h['text'] === ''));

        $h1Count = count($h1s);
        $h1TextList = array_values(array_filter(array_map(fn($h) => $h['text'], $h1s)));

        $add(
            'H1 único',
            $h1Count === 1,
            $h1Count === 1 ? 'H1: ' . ($h1TextList[0] ?? '') : ($h1Count === 0 ? 'Sin H1' : 'Se detectaron ' . $h1Count . ' H1'),
            2
        );

        $firstHeading = $headings[0]['level'] ?? null;
        $add(
            'El primer heading es H1',
            $firstHeading === 1,
            $firstHeading ? 'Primer heading: H' . $firstHeading : 'Sin headings',
            1.5
        );

        $skips = [];
        $prevLevel = null;
        foreach ($headings as $heading) {
            $level = $heading['level'];
            if ($prevLevel !== null && ($level - $prevLevel) > 1) {
                $skips[] = 'H' . $prevLevel . ' → H' . $level;
            }
            $prevLevel = $level;
        }
        $add(
            'Sin saltos de nivel',
            empty($skips),
            empty($skips) ? 'Jerarquía continua' : implode(', ', $skips),
            1.5
        );

        $add(
            'H2 presentes',
            count($h2s) >= 1,
            count($h2s) >= 1 ? 'H2: ' . count($h2s) : 'No hay H2',
            1
        );

        $add(
            'Encabezados con texto',
            count($emptyHeadings) === 0,
            count($emptyHeadings) === 0 ? 'Todos con texto' : count($emptyHeadings) . ' sin texto',
            1
        );

        $h1Length = $h1TextList ? $this->stringLength($h1TextList[0]) : 0;
        $add(
            'Longitud H1 recomendada (20-70 caracteres)',
            $h1Length >= 20 && $h1Length <= 70,
            $h1Length ? $h1Length . ' caracteres' : 'Sin H1',
            1
        );

        $score = $this->calculateScore($checks);
        $recommendations = $this->buildRecommendations($checks);

        return [
            'counts' => $counts,
            'checks' => $checks,
            'recommendations' => $recommendations,
            'score' => $score,
            'outline' => $outline,
        ];
    }

    private function buildRecommendations(array $checks): array
    {
        $map = [
            'Encabezados detectados' => 'Incluya encabezados H1-H6 para organizar el contenido y mejorar la legibilidad.',
            'H1 único' => 'Mantenga un único H1 que represente el tema principal de la página.',
            'El primer heading es H1' => 'Inicie la jerarquía con un H1 y luego desarrolle las secciones con H2 y niveles inferiores.',
            'Sin saltos de nivel' => 'Evite saltos de jerarquía (por ejemplo, de H2 a H4). Use niveles consecutivos.',
            'H2 presentes' => 'Agregue H2 para dividir el contenido en secciones principales y facilitar la lectura.',
            'Encabezados con texto' => 'Complete o elimine encabezados vacíos para evitar señales de contenido incompleto.',
            'Longitud H1 recomendada (20-70 caracteres)' => 'Ajuste el H1 a un rango de 20 a 70 caracteres para mayor claridad.',
        ];

        $recommendations = [];
        foreach ($checks as $check) {
            if (!$check['ok'] && isset($map[$check['label']])) {
                $recommendations[] = $map[$check['label']];
            }
        }

        if (empty($recommendations)) {
            $recommendations[] = 'La estructura de títulos cumple con las buenas prácticas SEO más comunes.';
        }

        return array_values(array_unique($recommendations));
    }

    private function calculateScore(array $checks): int
    {
        $total = array_reduce($checks, fn($acc, $c) => $acc + ($c['weight'] ?? 1), 0);
        $ok = array_reduce($checks, fn($acc, $c) => $acc + ($c['ok'] ? ($c['weight'] ?? 1) : 0), 0);
        return (int) round(($ok / max($total, 1)) * 100);
    }

    private function stringLength(string $value): int
    {
        if (function_exists('mb_strlen')) {
            return mb_strlen($value, 'UTF-8');
        }

        return strlen($value);
    }
}
