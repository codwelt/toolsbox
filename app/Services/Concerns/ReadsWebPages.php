<?php

namespace App\Services\Concerns;

use App\Exceptions\BlockedUrlException;
use App\Services\SafeHttpClient;
use DOMDocument;
use DOMXPath;
use Illuminate\Support\Facades\Http;

trait ReadsWebPages
{
    private function normalizeUrl(string $url): ?string
    {
        $url = trim($url);
        if (! $url) {
            return null;
        }
        if (! preg_match('#^https?://#i', $url)) {
            $url = 'https://'.$url;
        }

        return filter_var($url, FILTER_VALIDATE_URL) ?: null;
    }

    /**
     * Lee la página en UTF-8. Si el sitio no responde usa el lector público r.jina.ai.
     *
     * @return array{0: string, 1: bool} contenido y si proviene del lector (texto, no HTML)
     */
    private function readPage(string $url, string $userAgent, int $timeout = 10): array
    {
        $headers = ['Accept' => 'text/html,application/xhtml+xml', 'User-Agent' => $userAgent];

        try {
            $response = app(SafeHttpClient::class)->get($url, $headers, $timeout);
            if ($response->successful()) {
                return [$this->toUtf8($response->body(), $response->header('Content-Type')), false];
            }
        } catch (BlockedUrlException $e) {
            throw $e;
        } catch (\Throwable $e) {
            // Se intenta con el lector público.
        }

        $fallback = Http::withHeaders($headers)->timeout($timeout)->get('https://r.jina.ai/'.$url);
        if (! $fallback->successful()) {
            throw new \RuntimeException('No pudimos leer la página.');
        }

        return [$fallback->body(), true];
    }

    private function toUtf8(string $html, string $contentType = ''): string
    {
        $charset = null;
        if (preg_match('/charset\s*=\s*["\']?([\w-]+)/i', $contentType, $match)
            || preg_match('/<meta[^>]+charset\s*=\s*["\']?([\w-]+)/i', substr($html, 0, 4096), $match)) {
            $charset = strtoupper($match[1]);
        }

        if ($charset === null || $charset === 'UTF-8' || $charset === 'UTF8') {
            $charset = mb_check_encoding($html, 'UTF-8') ? 'UTF-8' : 'Windows-1252';
        } elseif ($charset === 'ISO-8859-1') {
            $charset = 'Windows-1252'; // Igual que los navegadores.
        }

        $converted = @iconv($charset, 'UTF-8//IGNORE', $html);

        return $converted === false ? mb_convert_encoding($html, 'UTF-8', 'UTF-8') : $converted;
    }

    /** Carga HTML que ya está en UTF-8, declare o no su codificación. */
    private function loadDocument(string $html): DOMDocument
    {
        $previous = libxml_use_internal_errors(true);
        $doc = new DOMDocument;
        $doc->loadHTML('<?xml encoding="UTF-8">'.$html);
        libxml_clear_errors();
        libxml_use_internal_errors($previous);

        return $doc;
    }

    /** Texto visible, sin scripts ni estilos. */
    private function visibleText(DOMDocument $doc, bool $preferMain = false): string
    {
        $copy = clone $doc;
        $xpath = new DOMXPath($copy);
        foreach (iterator_to_array($xpath->query('//script|//style|//noscript|//template')) as $node) {
            $node->parentNode?->removeChild($node);
        }
        // Separa bloques para no pegar la última palabra de uno con la primera del siguiente.
        foreach (iterator_to_array($xpath->query('//p|//div|//li|//h1|//h2|//h3|//h4|//h5|//h6|//td|//th|//br|//section|//option|//a')) as $node) {
            $node->parentNode?->insertBefore($copy->createTextNode(' '), $node->nextSibling);
        }

        $root = ($preferMain ? $xpath->query('//main')->item(0) : null) ?? $xpath->query('//body')->item(0) ?? $copy;

        return trim(preg_replace('/\s+/u', ' ', $root->textContent) ?? '');
    }
}
