<?php

namespace App\Support;

/**
 * Lee config/tools.php y arma con él todo lo que buscadores y visitantes necesitan de cada página.
 */
class ToolCatalog
{
    private const ORGANIZATION = [
        '@type' => 'Organization',
        'name' => 'Codwelt S.A.S.',
        'url' => 'https://codwelt.com',
    ];

    /** Codwelt con sus redes oficiales: la lista es la misma del encabezado y del pie. */
    private static function organization(): array
    {
        static $networks = null;
        $networks ??= json_decode(file_get_contents(resource_path('catalog/social.json')), true, flags: JSON_THROW_ON_ERROR);

        return self::ORGANIZATION + ['sameAs' => array_column($networks, 'url')];
    }

    /** Dónde ocurre el trabajo de cada herramienta: se muestra en la página y en llms.txt. */
    public const PROCESSING = [
        'browser' => 'Se procesa en tu navegador',
        'server' => 'Se procesa en el servidor y no se guarda',
        'mixed' => 'En tu navegador; algunos formatos, en el servidor sin guardarse',
        'url' => 'Lee una página pública',
        'network' => 'Lee los datos de tu conexión',
        'domains' => 'En tu navegador; el dominio se consulta en su registro oficial',
        'languagetool' => 'Revisa el texto con LanguageTool',
    ];

    /** @return array<string, array<string, mixed>> Herramientas por clave. */
    public static function all(): array
    {
        return collect(config('tools.categories', []))
            ->flatMap(fn (array $category) => $category['items'] ?? [])
            ->all();
    }

    public static function findByPath(?string $path): ?array
    {
        $path = '/'.trim((string) $path, '/');

        return collect(self::all())->firstWhere('path', $path);
    }

    /** Contenido visible debajo de la herramienta. */
    public static function content(?string $path): ?array
    {
        $tool = self::findByPath($path);
        if (! $tool) {
            return null;
        }

        $all = self::all();

        return [
            'name' => $tool['name'],
            'h1' => $tool['h1'],
            'description' => $tool['description'],
            'icon' => $tool['icon'],
            'processing' => self::PROCESSING[$tool['processing']],
            'limit' => $tool['limit'],
            'summary' => $tool['summary'],
            'updatedAt' => $tool['updated_at'],
            'howTitle' => $tool['how_title'],
            'steps' => $tool['steps'],
            'faq' => $tool['faq'],
            'related' => collect($tool['related'])
                ->map(fn (string $key) => ['name' => $all[$key]['name'], 'path' => $all[$key]['path'], 'icon' => $all[$key]['icon']])
                ->all(),
            'guides' => self::toolGuides($tool['path']),
            'cta' => $tool['cta'],
        ];
    }

    /** Guías de la portada, por tema. */
    public static function homeGuides(): array
    {
        return array_map(fn (array $group) => [...$group, 'guides' => self::guides($group['guides'])], config('tools.guides.home'));
    }

    private static function toolGuides(string $path): array
    {
        foreach (config('tools.categories') as $topic => $category) {
            foreach ($category['items'] as $key => $tool) {
                if ($tool['path'] === $path) {
                    return self::guides(config("tools.guides.tools.$key") ?? config("tools.guides.topics.$topic"));
                }
            }
        }

        return [];
    }

    private static function guides(array $keys): array
    {
        return array_map(function (string $key) {
            [$slug, $title] = config("tools.guides.guides.$key");

            return ['title' => $title, 'url' => "https://codwelt.com/$slug/"];
        }, $keys);
    }

    /** Título, descripción, canonical, imagen y datos estructurados de la página. */
    public static function meta(?string $path): array
    {
        $home = config('tools.home');
        $image = rtrim($home['canonical'], '/').'/og-toolsbox.png';

        if ('/'.trim((string) $path, '/') === '/') {
            return [
                'title' => $home['title'],
                'description' => $home['description'],
                'canonical' => $home['canonical'],
                'image' => $image,
                'jsonLd' => self::homeJsonLd($home),
            ];
        }

        $tool = self::findByPath($path);
        if (! $tool) {
            return [
                'title' => 'Página no encontrada | ToolsBox de Codwelt',
                'description' => 'Esta dirección no existe. Revisa la lista de herramientas gratuitas de ToolsBox.',
                'canonical' => null,
                'image' => $image,
                'jsonLd' => [],
            ];
        }

        return [
            'title' => $tool['title'],
            'description' => $tool['description'],
            'canonical' => $tool['canonical'],
            'image' => $image,
            'jsonLd' => self::toolJsonLd($tool, $home),
        ];
    }

    private static function homeJsonLd(array $home): array
    {
        return [
            [
                '@context' => 'https://schema.org',
                '@type' => 'WebSite',
                'name' => 'ToolsBox de Codwelt',
                'url' => $home['canonical'],
                'inLanguage' => 'es',
                'publisher' => self::organization(),
            ],
            [
                '@context' => 'https://schema.org',
                '@type' => 'ItemList',
                'name' => $home['h1'],
                'itemListElement' => collect(self::all())->values()->map(fn (array $tool, int $index) => [
                    '@type' => 'ListItem',
                    'position' => $index + 1,
                    'name' => $tool['name'],
                    'url' => $tool['canonical'],
                ])->all(),
            ],
            self::faqJsonLd($home['faq']),
        ];
    }

    private static function faqJsonLd(array $faq): array
    {
        return [
            '@context' => 'https://schema.org',
            '@type' => 'FAQPage',
            'mainEntity' => collect($faq)->map(fn (array $item) => [
                '@type' => 'Question',
                'name' => $item['question'],
                'acceptedAnswer' => ['@type' => 'Answer', 'text' => e($item['answer'])],
            ])->all(),
        ];
    }

    private static function toolJsonLd(array $tool, array $home): array
    {
        return [
            [
                '@context' => 'https://schema.org',
                '@type' => 'WebApplication',
                'name' => $tool['name'],
                'description' => $tool['summary'],
                'url' => $tool['canonical'],
                'applicationCategory' => 'UtilitiesApplication',
                'operatingSystem' => 'Web',
                'inLanguage' => 'es',
                'isAccessibleForFree' => true,
                'dateModified' => $tool['updated_at'],
                'offers' => ['@type' => 'Offer', 'price' => '0', 'priceCurrency' => 'COP'],
                'publisher' => self::organization(),
            ],
            self::faqJsonLd($tool['faq']),
            [
                '@context' => 'https://schema.org',
                '@type' => 'BreadcrumbList',
                'itemListElement' => [
                    ['@type' => 'ListItem', 'position' => 1, 'name' => 'ToolsBox', 'item' => $home['canonical']],
                    ['@type' => 'ListItem', 'position' => 2, 'name' => $tool['name'], 'item' => $tool['canonical']],
                ],
            ],
        ];
    }

    /** HTML de la página generado en el build; vacío si aún no se ha generado. */
    public static function prerendered(?string $path): string
    {
        $path = '/'.trim((string) $path, '/');
        if ($path !== '/' && ! self::findByPath($path)) {
            return '';
        }

        $file = resource_path('prerender/'.(trim($path, '/') ?: 'home').'.html');

        return is_file($file) ? file_get_contents($file) : '';
    }
}
