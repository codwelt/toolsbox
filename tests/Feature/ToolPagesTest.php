<?php

namespace Tests\Feature;

use App\Support\ToolCatalog;
use DOMDocument;
use DOMXPath;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class ToolPagesTest extends TestCase
{
    public static function toolPaths(): array
    {
        $config = require __DIR__.'/../../config/tools.php';

        return collect($config['categories'])
            ->flatMap(fn (array $category) => $category['items'])
            ->map(fn (array $tool) => [$tool['path']])
            ->all();
    }

    #[DataProvider('toolPaths')]
    public function test_page_has_its_own_content_without_javascript(string $path): void
    {
        $tool = ToolCatalog::findByPath($path);
        $xpath = $this->xpath($this->get($path)->assertOk()->getContent());
        $text = fn (string $query) => trim(preg_replace('/\s+/u', ' ', $xpath->evaluate("string($query)")));

        $this->assertSame($tool['title'], $text('//title'));
        $this->assertSame($tool['description'], $text('//meta[@name="description"]/@content'));
        $this->assertSame($tool['canonical'], $text('//link[@rel="canonical"]/@href'));
        $this->assertSame(1, $xpath->query('//h1')->length);
        $this->assertSame($tool['h1'], $text('//h1'));

        $main = $text('//main');
        foreach ([$tool['summary'], ...$tool['steps'], ...array_column($tool['faq'], 'question'), ...array_column($tool['faq'], 'answer')] as $copy) {
            $this->assertStringContainsString($copy, $main);
        }
        foreach ($tool['related'] as $key) {
            $related = ToolCatalog::all()[$key]['path'];
            $this->assertGreaterThan(0, $xpath->query("//main//a[@href='$related']")->length, "Falta el enlace a $related");
        }

        $schemas = [];
        foreach ($xpath->query('//script[@type="application/ld+json"]') as $script) {
            $schemas[] = json_decode($script->textContent, true, flags: JSON_THROW_ON_ERROR)['@type'];
        }
        $this->assertSame(['WebApplication', 'FAQPage', 'BreadcrumbList'], $schemas);
    }

    public function test_titles_and_descriptions_are_unique_and_fit_in_results(): void
    {
        $tools = collect(ToolCatalog::all());

        foreach (['title', 'description', 'h1'] as $field) {
            $this->assertSame([], $tools->pluck($field)->duplicates()->all(), "Hay valores repetidos en $field");
        }
        foreach ($tools as $key => $tool) {
            $this->assertLessThanOrEqual(60, mb_strlen($tool['title']), $key);
            $this->assertLessThanOrEqual(155, mb_strlen($tool['description']), $key);
        }
    }

    public function test_sitemap_lists_every_page(): void
    {
        $xml = simplexml_load_string($this->get('/sitemap.xml')->assertOk()->getContent());
        $expected = [config('tools.home.canonical'), ...array_column(ToolCatalog::all(), 'canonical')];

        $this->assertCount(count($expected), $xml->url);
        foreach ($xml->url as $index => $url) {
            $this->assertContains((string) $url->loc, $expected);
            $this->assertMatchesRegularExpression('/^\d{4}-\d{2}-\d{2}$/', (string) $url->lastmod);
        }
    }

    public function test_home_explains_what_toolsbox_is(): void
    {
        $xpath = $this->xpath($this->get('/')->assertOk()->getContent());
        $main = preg_replace('/\s+/u', ' ', $xpath->evaluate('string(//main)'));

        $this->assertStringContainsString(config('tools.home.about'), $main);
        foreach (config('tools.home.faq') as $item) {
            $this->assertStringContainsString($item['answer'], $main);
        }
        foreach (ToolCatalog::all() as $tool) {
            $this->assertGreaterThan(0, $xpath->query("//main//a[@href='{$tool['path']}']")->length);
        }
    }

    public function test_llms_txt_lists_every_tool(): void
    {
        $response = $this->get('/llms.txt')->assertOk();

        foreach (ToolCatalog::all() as $tool) {
            $response->assertSee("[{$tool['name']}]({$tool['canonical']}): {$tool['summary']}", false);
        }
    }

    public function test_catalog_components_exist(): void
    {
        foreach (array_filter(array_column(ToolCatalog::all(), 'component')) as $component) {
            $this->assertFileExists(resource_path("js/Pages/$component.vue"));
        }
    }

    public function test_shared_viewers_are_not_indexed(): void
    {
        foreach (['/ver-menu' => 'menu', '/ver-catalogo' => 'catalog'] as $path => $kind) {
            $response = $this->get($path)->assertOk()->assertInertia(fn ($page) => $page->where('kind', $kind)->where('ads', null));

            $this->assertStringContainsString('noindex', $this->xpath($response->getContent())->evaluate('string(//meta[@name="robots"]/@content)'));
            $this->assertStringNotContainsString($path, $this->get('/sitemap.xml')->getContent());
        }
    }

    public function test_ads_need_a_valid_account_and_only_appear_with_content(): void
    {
        config(['adsense.client' => '', 'adsense.slots' => ['tool' => '123', 'content' => '456']]);
        $this->get('/unir-pdf')->assertOk()->assertDontSee('google-adsense-account')->assertInertia(fn ($page) => $page->where('ads', null));
        $this->get('/publicidad-y-cookies')->assertNotFound();

        config(['adsense.client' => 'ca-pub-1234567890123456']);
        foreach (['/', '/unir-pdf'] as $path) {
            $this->get($path)->assertOk()
                ->assertSee('<meta name="google-adsense-account" content="ca-pub-1234567890123456">', false)
                ->assertInertia(fn ($page) => $page->where('ads.slots.content', '456')->where('ads.test', true));
        }
        $this->get('/ver-menu')->assertOk()->assertInertia(fn ($page) => $page->where('ads', null));
        $this->get('/no-existe')->assertNotFound()->assertInertia(fn ($page) => $page->where('ads', null));
        $this->get('/publicidad-y-cookies')->assertOk()->assertSee('content="noindex"', false);
        $this->assertStringNotContainsString('/publicidad-y-cookies', $this->get('/sitemap.xml')->getContent());

        config(['adsense.enabled' => false]);
        $this->get('/unir-pdf')->assertDontSee('google-adsense-account');
    }

    public function test_social_networks_are_linked_in_header_and_footer(): void
    {
        $networks = json_decode(file_get_contents(resource_path('catalog/social.json')), true);
        $this->assertCount(6, $networks);

        foreach (['/', '/unir-pdf'] as $path) {
            $html = $this->get($path)->assertOk()->getContent();
            $xpath = $this->xpath($html);
            foreach ($networks as $network) {
                $this->assertSame(2, $xpath->query("//a[@href='{$network['url']}']")->length, $network['name']);
                $this->assertStringContainsString($network['url'], str_replace('\\/', '/', $xpath->evaluate('string(//script[@type="application/ld+json"][1])')));
            }
        }
    }

    public function test_guides_are_linked_from_home_and_every_tool(): void
    {
        $known = config('tools.guides.guides');
        $used = array_merge(...array_values(config('tools.guides.topics')), ...array_values(config('tools.guides.tools')), ...array_column(config('tools.guides.home'), 'guides'));
        $this->assertSame([], array_values(array_diff($used, array_keys($known))), 'Guías que no existen');
        $this->assertSame([], array_values(array_diff(array_keys($known), $used)), 'Guías sin usar');
        $this->assertSame([], array_values(array_diff(array_keys(config('tools.guides.tools')), array_keys(ToolCatalog::all()))), 'Herramientas que no existen');

        foreach (ToolCatalog::all() as $tool) {
            $urls = array_column(ToolCatalog::content($tool['path'])['guides'], 'url');
            $this->assertCount(3, array_unique($urls), $tool['path']);
        }

        foreach (['/', '/calculadora-peso-volumetrico'] as $path) {
            $xpath = $this->xpath($this->get($path)->assertOk()->getContent());
            $this->assertGreaterThan(0, $xpath->query("//main//a[contains(@href,'como-crear-una-tienda-virtual-en-colombia')]")->length, $path);
            $this->assertGreaterThan(0, $xpath->query("//footer//a[contains(@href,'/portafolio/')]")->length, $path);
        }
    }

    public function test_unknown_url_is_a_real_404(): void
    {
        $this->get('/herramienta-que-no-existe')
            ->assertNotFound()
            ->assertSee('<meta name="robots" content="noindex">', false);
    }

    private function xpath(string $html): DOMXPath
    {
        $document = new DOMDocument;
        @$document->loadHTML('<?xml encoding="UTF-8">'.$html);

        return new DOMXPath($document);
    }
}
