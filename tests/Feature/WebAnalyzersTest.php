<?php

namespace Tests\Feature;

use App\Services\AiWebsiteDetectorService;
use App\Services\HeadingStructureAnalyzerService;
use App\Services\OrthographyCheckerService;
use App\Services\SafeHttpClient;
use App\Services\SeoAnalyzerService;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class WebAnalyzersTest extends TestCase
{
    private const URL = 'http://93.184.216.34/';

    #[DataProvider('internalUrls')]
    public function test_internal_addresses_are_never_requested(string $url): void
    {
        Http::fake();

        foreach (['seo-analyzer', 'seo-heading-structure', 'ai-website-detector'] as $tool) {
            $this->postJson("/api/tools/$tool", ['url' => $url])->assertStatus(422);
        }

        Http::assertNothingSent();
    }

    public static function internalUrls(): array
    {
        return [
            ['http://127.0.0.1/'], ['http://localhost/'], ['http://10.0.0.5/'], ['http://192.168.1.1/'],
            ['http://169.254.169.254/latest/meta-data/'], ['http://[::1]/'], ['http://[::ffff:127.0.0.1]/'],
            ['http://93.184.216.34:3306/'],
        ];
    }

    public function test_redirects_to_internal_addresses_are_blocked(): void
    {
        Http::fake([self::URL => Http::response('', 302, ['Location' => 'http://127.0.0.1/secreto'])]);

        $this->postJson('/api/tools/seo-heading-structure', ['url' => self::URL])->assertStatus(422);

        Http::assertSentCount(1);
    }

    public function test_public_ip_detection(): void
    {
        $this->assertTrue(SafeHttpClient::isPublicIp('93.184.216.34'));
        $this->assertFalse(SafeHttpClient::isPublicIp('100.64.0.1'));
        $this->assertFalse(SafeHttpClient::isPublicIp('0.0.0.0'));
    }

    public function test_accents_survive_when_the_page_does_not_declare_its_charset(): void
    {
        $this->fakePage('<html><head><title>Diseño en Bogotá</title></head><body><h1>Año nuevo</h1></body></html>');

        $this->assertSame('Año nuevo', app(HeadingStructureAnalyzerService::class)->analyze(self::URL)['headings'][0]['text']);
        $this->assertSame('Diseño en Bogotá', app(SeoAnalyzerService::class)->analyze(self::URL)['title']);
    }

    public function test_ai_detector_does_not_confuse_words_with_builders(): void
    {
        $this->fakePage('<html><head><title>Cairo</title></head><body><h1>Cairo</h1><p>Viaje a Cairo durante el invierno.</p></body></html>');

        $this->assertSame([], app(AiWebsiteDetectorService::class)->analyze(self::URL)['builder_matches']);
    }

    public function test_spelling_offsets_point_to_the_reported_word(): void
    {
        $text = str_repeat('Texto correcto 😀. ', 10).'Hubo un herror aquí.';
        $offset = strlen(mb_convert_encoding(mb_strstr($text, 'herror', true), 'UTF-16LE')) / 2;
        Http::fake(['api.languagetool.org/*' => Http::response(['matches' => [[
            'message' => 'Error', 'offset' => $offset, 'length' => 6,
            'replacements' => [['value' => 'error']], 'rule' => ['id' => 'X', 'issueType' => 'misspelling', 'category' => ['name' => 'Ortografía']],
            'context' => ['text' => 'Hubo un herror aquí.', 'offset' => 8, 'length' => 6],
        ]]])]);

        $match = app(OrthographyCheckerService::class)->analyze($text, null)['matches'][0];

        $this->assertSame([$offset, 6], [$match['offset'], $match['length']]);
    }

    private function fakePage(string $html): void
    {
        Http::fake([self::URL => Http::response($html, 200, ['Content-Type' => 'text/html']), '*' => Http::response('', 404)]);
    }
}
