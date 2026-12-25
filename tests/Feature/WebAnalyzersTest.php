<?php

namespace Tests\Feature;

use App\Services\AiWebsiteDetectorService;
use App\Services\HeadingStructureAnalyzerService;
use App\Services\OrthographyCheckerService;
use App\Services\SafeHttpClient;
use App\Services\SeoAnalyzerService;
use App\Support\RobotsTxt;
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

    public function test_spelling_language_is_validated_and_forwarded(): void
    {
        Http::fake(['api.languagetool.org/*' => Http::response(['language' => ['name' => 'French'], 'matches' => []])]);

        $this->postJson('/api/tools/orthography-checker', ['text' => 'Bonjour', 'language' => 'xx'])->assertStatus(422);
        $this->postJson('/api/tools/orthography-checker', ['text' => 'Bonjour', 'language' => 'fr', 'picky' => false])->assertOk()->assertJsonPath('language', 'French');

        Http::assertSent(fn ($request) => $request['language'] === 'fr' && $request['level'] === 'default');
    }

    public function test_robots_rules_follow_google_precedence(): void
    {
        $robots = new RobotsTxt("User-agent: *\nDisallow: /privado\nAllow: /privado/publico\nDisallow: /*.pdf$\n\nUser-agent: GPTBot\nUser-agent: ClaudeBot\nDisallow: /\n\nSitemap: https://a.co/s.xml");

        $this->assertTrue($robots->allows('Googlebot', '/'));
        $this->assertFalse($robots->allows('Googlebot', '/privado/x'));
        $this->assertTrue($robots->allows('Googlebot', '/privado/publico/x'));
        $this->assertFalse($robots->allows('Googlebot', '/a/b.pdf'));
        $this->assertTrue($robots->allows('Googlebot', '/a/b.pdf?x=1'));
        $this->assertFalse($robots->allows('GPTBot', '/'));
        $this->assertFalse($robots->allows('ClaudeBot', '/hola'));
        $this->assertSame(['https://a.co/s.xml'], $robots->sitemaps);
        $this->assertTrue((new RobotsTxt("User-agent: *\nDisallow:"))->allows('Googlebot', '/x'));
    }

    public function test_seo_analyzer_accepts_pasted_html_without_visiting_anything(): void
    {
        Http::fake();

        $response = $this->postJson('/api/tools/seo-analyzer', [
            'html' => '<html><head><title>Café de origen</title><meta name="robots" content="noindex"></head><body><h1>Café</h1><img src="a.jpg"><img src="b.jpg" alt=""></body></html>',
            'keyword' => 'cafe',
        ])->assertOk()->assertJsonPath('images.without_alt', 1)->assertJsonPath('keyword.in_title', true)->assertJsonPath('keyword.in_description', false);

        $this->assertSame('fail', $this->check($response->json('checks'), 'Permite aparecer en buscadores')['status']);
        Http::assertNothingSent();
    }

    public function test_seo_analyzer_does_not_invent_metadata_when_only_the_public_reader_answers(): void
    {
        Http::fake([
            'r.jina.ai/*' => Http::response("Title: Mi sitio\n\nURL Source: x\n\nMarkdown Content:\n# Hola\n\nTexto"),
            '*' => Http::response('', 403),
        ]);

        $result = app(SeoAnalyzerService::class)->analyze(self::URL);

        $this->assertSame(['Mi sitio', '', ''], [$result['title'], $result['canonical'], $result['viewport']]);
        $this->assertSame(['Hola'], $result['h1s']);
        $this->assertSame('skip', $this->check($result['checks'], 'Meta descripción')['status']);
        $this->assertSame('skip', $this->check($result['checks'], 'URL canónica')['status']);
    }

    public function test_heading_analyzer_explains_each_problem(): void
    {
        $headings = app(HeadingStructureAnalyzerService::class)->analyze('', '<body><nav><h2>Menú</h2></nav><h1>Tema</h1><h3></h3><h1><img src="x" alt="Logo"></h1></body>')['headings'];

        $this->assertSame(['nav', 'content', 'content', 'content'], array_column($headings, 'area'));
        $this->assertSame([], $headings[1]['issues']);
        $this->assertCount(2, $headings[2]['issues']);
        $this->assertSame('Logo', $headings[3]['text']);
        $this->assertStringContainsString('Otro H1', $headings[3]['issues'][0]);
    }

    #[DataProvider('aiVerdicts')]
    public function test_ai_detector_verdict_depends_on_evidence(string $head, string $verdict): void
    {
        $this->fakePage("<html><head>{$head}</head><body><p>Hola</p></body></html>");

        $this->assertSame($verdict, app(AiWebsiteDetectorService::class)->analyze(self::URL)['verdict']);
    }

    public static function aiVerdicts(): array
    {
        return [
            ['<script src="https://cdn.gpteng.co/x.js"></script>', 'evidence'],
            ['<meta name="generator" content="Wix.com Website Builder">', 'possible'],
            ['<meta name="generator" content="WordPress 7.2">', 'none'],
            ['<meta name="description" content="Imágenes AI generated para tu marca">', 'none'],
        ];
    }

    public function test_ip_uses_cloudflare_data_over_forged_headers(): void
    {
        $this->getJson('/api/tools/ip-info', ['CF-Connecting-IP' => '192.0.2.10', 'X-Forwarded-For' => '1.1.1.1', 'CF-IPCountry' => 'CO'])
            ->assertOk()->assertJsonPath('ip', '192.0.2.10')->assertJsonPath('country', 'CO');
        $this->getJson('/api/tools/ip-info', ['X-Forwarded-For' => 'no-es-una-ip'])->assertJsonPath('ip', '127.0.0.1')->assertJsonPath('country', null);
    }

    private function check(array $checks, string $label): array
    {
        return collect($checks)->firstWhere('label', $label);
    }

    private function fakePage(string $html): void
    {
        Http::fake([self::URL => Http::response($html, 200, ['Content-Type' => 'text/html']), '*' => Http::response('', 404)]);
    }
}
