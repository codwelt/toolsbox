<?php

namespace App\Services;

use App\Services\Concerns\ReadsWebPages;
use Illuminate\Support\Facades\Http;
use function e;

class OrthographyCheckerService
{
    use ReadsWebPages;

    public const LANGUAGES = ['auto', 'es', 'en-US', 'en-GB', 'pt-BR', 'pt-PT', 'fr', 'it', 'de-DE', 'ca-ES'];

    private const MAX_TEXT_LENGTH = 8000;

    public function analyze(?string $text, ?string $url, string $language = 'es', bool $picky = true): array
    {
        if (empty($text) && empty($url)) {
            throw new \InvalidArgumentException('Proporciona texto o una URL para analizar.');
        }

        $source = 'text';
        $normalizedUrl = null;
        $usedFallback = false;

        $textValue = trim((string) $text);

        if (!empty($url)) {
            $normalizedUrl = $this->normalizeUrl($url);
            if (!$normalizedUrl) {
                throw new \InvalidArgumentException('URL inválida.');
            }

            $source = 'url';
            [$html, $usedFallback] = $this->readPage($normalizedUrl, 'Toolsbox-OrthographyChecker/1.0', 12);
            if ($usedFallback) {
                $html = $this->buildHtmlFromFallback($html, $normalizedUrl);
            }
            $textValue = $this->visibleText($this->loadDocument($html));
        }

        if ($textValue === '') {
            throw new \InvalidArgumentException('No hay texto para analizar.');
        }

        $truncated = $this->truncateText($textValue);
        $analysis = $this->callLanguageTool($truncated, $language, $picky);
        $matches = $this->formatMatches($analysis['matches'] ?? []);

        return [
            'text' => $truncated,
            'original_text' => $textValue,
            'language' => $analysis['language']['detectedLanguage']['name'] ?? $analysis['language']['name'] ?? $language,
            'matches' => $matches,
            'matches_count' => count($matches),
            'source' => $source,
            'url' => $normalizedUrl,
            'used_fallback' => $usedFallback,
            'max_length' => self::MAX_TEXT_LENGTH,
            'analyzed_length' => mb_strlen($truncated),
            'input_length' => mb_strlen($textValue),
            'truncated' => mb_strlen($truncated) < mb_strlen($textValue),
        ];
    }

    private function truncateText(string $text): string
    {
        return mb_substr($text, 0, self::MAX_TEXT_LENGTH);
    }

    private function callLanguageTool(string $text, string $language, bool $picky): array
    {
        $payload = [
            'language' => $language,
            'text' => $text,
            'level' => $picky ? 'picky' : 'default',
        ];

        $response = Http::asForm()
            ->timeout(15)
            ->withHeaders(['User-Agent' => 'Toolsbox-OrthographyChecker/1.0'])
            ->post('https://api.languagetool.org/v2/check', $payload);

        if ($response->status() === 429) {
            throw new \RuntimeException('El servicio de corrección recibió demasiadas consultas. Espera un minuto y vuelve a intentarlo.');
        }
        if (!$response->successful()) {
            throw new \RuntimeException('No pudimos analizar el texto.');
        }

        return $response->json();
    }

    private function formatMatches(array $matches): array
    {
        $formatted = [];
        foreach (array_values($matches) as $index => $match) {
            $context = $match['context'] ?? [];
            $contextText = $context['text'] ?? '';
            $contextOffset = max(0, (int) ($context['offset'] ?? 0));
            $length = max(0, (int) ($context['length'] ?? $match['length'] ?? 0));
            $word = $this->extractSegment($contextText, $contextOffset, $length);
            $textOffset = max(0, (int) ($match['offset'] ?? 0));
            $textLength = max(0, (int) ($match['length'] ?? 0));
            $replacements = array_values(array_filter(array_unique(array_map(
                fn ($replacement) => $replacement['value'] ?? '',
                array_slice($match['replacements'] ?? [], 0, 8)
            )), fn ($value) => $value !== ''));

            $issueType = strtolower($match['rule']['issueType'] ?? 'other');

            $formatted[] = [
                'id' => $match['rule']['id'] ?? "orthography_match_{$index}",
                'message' => $match['message'] ?? '',
                'short_message' => $match['shortMessage'] ?? '',
                'issue_type' => $issueType,
                'issue_type_label' => $this->issueTypeLabel($issueType),
                'rule' => $match['rule']['id'] ?? '',
                'rule_url' => $match['rule']['urls'][0]['value'] ?? null,
                'replacements' => $replacements,
                'context_text' => $contextText,
                // Posición en el texto completo, en unidades UTF-16 (como las cadenas de JavaScript).
                'offset' => $textOffset,
                'length' => $textLength,
                'word' => $word,
                'sentence' => $match['sentence'] ?? '',
            ];
        }

        return $formatted;
    }

    private function extractSegment(string $text, int $offset, int $length): string
    {
        if ($offset < 0) {
            $offset = 0;
        }
        if ($length <= 0) {
            return '';
        }

        // LanguageTool cuenta en UTF-16: un emoji ocupa dos posiciones.
        $utf16 = mb_convert_encoding($text, 'UTF-16LE', 'UTF-8');

        return mb_convert_encoding(substr($utf16, $offset * 2, $length * 2), 'UTF-8', 'UTF-16LE');
    }

    private function issueTypeLabel(string $type): string
    {
        return match ($type) {
            'misspelling' => 'Ortografía',
            'grammar', 'duplication', 'inconsistency' => 'Gramática',
            'punctuation', 'typographical', 'whitespace' => 'Puntuación y tipografía',
            'style', 'locale-violation', 'register' => 'Estilo',
            default => 'Otros',
        };
    }

    private function buildHtmlFromFallback(string $rawText, string $targetUrl): string
    {
        $lines = array_filter(array_map('trim', preg_split('/\r?\n/', $rawText ?? '') ?? []));
        $bodyParts = [];
        foreach ($lines as $line) {
            $line = trim($line);
            if ($line === '') {
                continue;
            }

            if (str_starts_with($line, '# ')) {
                $bodyParts[] = '<h1>' . e(substr($line, 2)) . '</h1>';
            } elseif (str_starts_with($line, '## ')) {
                $bodyParts[] = '<h2>' . e(substr($line, 3)) . '</h2>';
            } else {
                $bodyParts[] = '<p>' . e($line) . '</p>';
            }
        }

        $fallbackBody = implode("\n", $bodyParts) ?: '<p>Contenido no disponible.</p>';

        return <<<HTML
<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>{$targetUrl}</title>
</head>
<body>{$fallbackBody}</body>
</html>
HTML;
    }
}
