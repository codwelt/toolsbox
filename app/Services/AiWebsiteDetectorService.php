<?php

namespace App\Services;

use App\Services\Concerns\ReadsWebPages;
use DOMXPath;
use Illuminate\Support\Str;

class AiWebsiteDetectorService
{
    use ReadsWebPages;

    /**
     * Huellas técnicas de cada constructor. Se buscan solo en la meta generator y en los
     * dominios desde los que la página carga recursos, nunca en el texto visible.
     */
    private array $aiBuilders = [
        ['name' => 'Lovable', 'generator' => ['lovable'], 'domains' => ['lovable.app', 'lovable.dev', 'gpteng.co']],
        ['name' => 'v0 (Vercel)', 'generator' => ['v0.app', 'v0.dev'], 'domains' => ['v0.app', 'v0.dev']],
        ['name' => 'Bolt', 'generator' => ['bolt.new'], 'domains' => ['bolt.new', 'bolt.host']],
        ['name' => 'Durable', 'generator' => ['durable'], 'domains' => ['durable.co', 'durable.ai']],
        ['name' => '10Web', 'generator' => ['10web'], 'domains' => ['10web.io', '10web.me']],
        ['name' => 'Framer', 'generator' => ['framer'], 'domains' => ['framer.com', 'framerusercontent.com', 'framer.website']],
        ['name' => 'Wix', 'generator' => ['wix.com'], 'domains' => ['wixstatic.com', 'parastorage.com']],
        ['name' => 'Hostinger Website Builder', 'generator' => ['hostinger website builder', 'zyro'], 'domains' => ['zyrosite.com']],
        ['name' => 'GoDaddy Website Builder', 'generator' => ['go daddy', 'godaddy'], 'domains' => ['wsimg.com']],
        ['name' => 'Webflow', 'generator' => ['webflow'], 'domains' => ['website-files.com']],
    ];

    public function analyze(string $url): array
    {
        $normalized = $this->normalizeUrl($url);
        if (!$normalized) {
            throw new \InvalidArgumentException('URL inválida.');
        }

        [$html, $usedFallback] = $this->readPage($normalized, 'Toolsbox-AI-Detector/1.0');
        if ($usedFallback) {
            $html = $this->buildHtmlFromFallback($html, $normalized);
        }
        $analysis = $this->analyzeHtml($html, $normalized);

        $analysis['used_fallback'] = $usedFallback;

        return $analysis;
    }

    private function analyzeHtml(string $html, string $targetUrl): array
    {
        $doc = $this->loadDocument($html);
        $xpath = new DOMXPath($doc);
        $text = $this->visibleText($doc, preferMain: true);
        $metrics = $this->computeTextMetrics($text);
        $builderMatches = $this->detectAiBuilders($xpath);
        $metaSignals = $this->detectMetaSignals($xpath);
        $aiScore = $this->estimateAiScore($builderMatches, $metaSignals, $metrics);

        return [
            'url' => $targetUrl,
            'domain' => parse_url($targetUrl, PHP_URL_HOST) ?? '',
            'ai_score' => $aiScore,
            'builder_matches' => $builderMatches,
            'meta_signals' => $metaSignals,
            'metrics' => $metrics,
            'text_preview' => Str::limit($text, 800, ''),
        ];
    }

    private function computeTextMetrics(string $text): array
    {
        if (!$text) {
            return [
                'wordCount' => 0,
                'sentenceCount' => 0,
                'avgSentenceLength' => 0,
                'typeTokenRatio' => 0,
                'repetitionRatio' => 0,
            ];
        }

        $words = preg_split('/\s+/u', $text);
        $sentences = preg_split('/[.!?¡¿;:]+/u', $text);
        $words = array_values(array_filter($words));
        $sentences = array_values(array_filter(array_map('trim', $sentences)));

        $wordCount = count($words);
        $sentenceCount = $sentences ? count($sentences) : 1;
        $avgSentenceLength = $wordCount / $sentenceCount;

        $freq = [];
        foreach ($words as $w) {
            $key = Str::lower($w);
            $freq[$key] = ($freq[$key] ?? 0) + 1;
        }
        $typeTokenRatio = count($freq) ? (count($freq) / max($wordCount, 1)) * 100 : 0;
        $topCounts = collect($freq)->sortDesc()->take(8)->sum();
        $repetitionRatio = $wordCount ? ($topCounts / $wordCount) * 100 : 0;

        return [
            'wordCount' => $wordCount,
            'sentenceCount' => $sentenceCount,
            'avgSentenceLength' => round($avgSentenceLength, 1),
            'typeTokenRatio' => round($typeTokenRatio),
            'repetitionRatio' => round($repetitionRatio),
        ];
    }

    private function detectAiBuilders(DOMXPath $xpath): array
    {
        $generator = strtolower($this->getMetaByNameOrProperty($xpath, 'generator') ?? '');
        $hosts = [];
        foreach ($xpath->query('//script/@src|//link/@href|//img/@src') as $attribute) {
            $host = parse_url(trim($attribute->nodeValue), PHP_URL_HOST);
            if ($host) {
                $hosts[strtolower($host)] = true;
            }
        }

        $matches = [];
        foreach ($this->aiBuilders as $builder) {
            $found = [];
            foreach ($builder['generator'] as $marker) {
                if (str_contains($generator, $marker)) {
                    $found[] = "generator: {$marker}";
                }
            }
            foreach ($builder['domains'] as $domain) {
                foreach (array_keys($hosts) as $host) {
                    if ($host === $domain || str_ends_with($host, '.'.$domain)) {
                        $found[] = $domain;
                        break;
                    }
                }
            }
            if ($found) {
                $matches[] = ['name' => $builder['name'], 'markers' => $found];
            }
        }

        return $matches;
    }

    private function detectMetaSignals(DOMXPath $xpath): array
    {
        $signals = [];
        $generator = $this->getMetaByNameOrProperty($xpath, 'generator');
        if ($generator) {
            $signals[] = ['label' => 'Meta generator', 'value' => $generator];
        }

        foreach ($xpath->query('//meta') as $meta) {
            $name = $meta->getAttribute('name') ?: $meta->getAttribute('property');
            $content = $meta->getAttribute('content');
            if (preg_match('/\bai[-_ ]?(generated|built|builder)\b|\bgenerated (by|with) ai\b/i', "{$name} {$content}")) {
                $signals[] = ['label' => 'Declaración de IA', 'value' => trim("{$name}: {$content}", ': ')];
            }
        }

        return array_slice($signals, 0, 4);
    }

    private function estimateAiScore(array $builderMatches, array $metaSignals, array $metrics): int
    {
        $score = 15;
        if (!empty($builderMatches)) {
            $score += 45;
        }
        // Tener meta generator es normal (WordPress, Hugo...): solo cuenta una declaración expresa.
        if (in_array('Declaración de IA', array_column($metaSignals, 'label'), true)) {
            $score += 20;
        }
        if ($metrics['typeTokenRatio'] < 35) {
            $score += 10;
        }
        if ($metrics['repetitionRatio'] > 18) {
            $score += 8;
        }
        if ($metrics['avgSentenceLength'] >= 10 && $metrics['avgSentenceLength'] <= 18) {
            $score += 5;
        }
        if ($metrics['wordCount'] < 80) {
            $score = max($score - 8, 0);
        }

        return (int) min(100, max(0, round($score)));
    }

    private function getMetaByNameOrProperty(DOMXPath $xpath, string $name): ?string
    {
        $query = "//meta[translate(@name, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')='{$name}' or translate(@property, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')='{$name}']";
        $node = $xpath->query($query)->item(0);
        if ($node) {
            $content = $node->getAttribute('content');
            return $content ? trim($content) : null;
        }
        return null;
    }

    private function buildHtmlFromFallback(string $rawText, string $targetUrl): string
    {
        $lines = collect(preg_split('/\r?\n/', $rawText ?? '') ?: [])->map(fn($l) => trim($l))->filter()->values();
        $title = $lines->first() ?: $targetUrl;
        $description = $lines->filter(fn($l) => strlen($l) > 20)->first() ?: $title;
        $bodyParts = $lines->map(function ($line) {
            if (Str::startsWith($line, '# ')) {
                return '<h1>' . e(Str::after($line, '# ')) . '</h1>';
            }
            if (Str::startsWith($line, '## ')) {
                return '<h2>' . e(Str::after($line, '## ')) . '</h2>';
            }
            if (Str::startsWith($line, '### ')) {
                return '<h3>' . e(Str::after($line, '### ')) . '</h3>';
            }
            return '<p>' . e($line) . '</p>';
        })->implode("\n");

        return <<<HTML
        <html>
            <head>
                <title>{$title}</title>
                <meta name="description" content="{$description}">
                <link rel="canonical" href="{$targetUrl}">
            </head>
            <body>
                {$bodyParts}
            </body>
        </html>
        HTML;
    }
}
