<?php

namespace App\Support;

/**
 * Lee config/tools.php y arma con él todo lo que buscadores y visitantes necesitan de cada página.
 */
class ToolCatalog
{
    private const ORGANIZATION = [
        '@type' => 'Organization',
        '@id' => 'https://codwelt.com/#organization',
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

    public static function url(string $path): string
    {
        return rtrim(config('tools.home.canonical'), '/').$path;
    }

    /** País cuya portada está en esa dirección, con su código. */
    public static function findCountry(?string $path): ?array
    {
        $path = '/'.trim((string) $path, '/');
        $code = collect(config('tools.countries'))->search(fn (array $country) => $country['path'] === $path);

        return $code ? ['code' => $code, ...config("tools.countries.$code")] : null;
    }

    private static function card(string $key, array $tool): array
    {
        return ['key' => $key, 'name' => $tool['name'], 'path' => $tool['path'], 'icon' => $tool['icon'], 'description' => $tool['description']];
    }

    /** Grupos del menú, la portada y llms.txt: primero lo que sirve en cualquier país y después cada país. */
    public static function groups(): array
    {
        $cards = fn (array $tools) => collect($tools)->map(fn (array $tool, string $key) => self::card($key, $tool))->values()->all();

        $general = collect(config('tools.categories'))->map(fn (array $category, string $key) => [
            'key' => $key,
            'label' => $category['label'],
            'country' => null,
            'path' => null,
            'items' => $cards(array_filter($category['items'], fn (array $tool) => ! isset($tool['country']))),
        ]);
        $countries = collect(config('tools.countries'))->map(fn (array $country, string $code) => [
            'key' => $code,
            'label' => $country['name'],
            'country' => $code,
            'path' => $country['path'],
            'items' => $cards(array_filter(self::all(), fn (array $tool) => ($tool['country'] ?? null) === $code)),
        ]);

        return $general->values()->merge($countries->values())->filter(fn (array $group) => $group['items'])->values()->all();
    }

    /** Contenido de la portada de un país. */
    public static function countryContent(string $path): array
    {
        $country = self::findCountry($path);
        $all = self::all();
        $cards = fn (array $keys) => array_map(fn (string $key) => self::card($key, $all[$key]), $keys);

        return [
            ...collect($country)->only(['code', 'name', 'h1', 'summary', 'figures', 'figures_note', 'sources', 'faq', 'updated_at'])->all(),
            'sections' => collect($country['sections'])->map(fn (array $keys, string $label) => ['label' => $label, 'items' => $cards($keys)])->values()->all(),
            'general' => $cards($country['general']),
            'others' => collect(config('tools.countries'))->except($country['code'])->map(fn (array $other) => ['name' => $other['name'], 'path' => $other['path']])->values()->all(),
        ];
    }

    /** La misma página en otros países: idioma => dirección, incluida la propia. Vacío si no hay otra. */
    private static function alternates(array $page): array
    {
        $countries = config('tools.countries');
        if (isset($page['code'])) {
            return collect($countries)->mapWithKeys(fn (array $country) => [$country['lang'] => self::url($country['path'])])->all();
        }

        $tools = collect(self::all());
        // La herramienta base es la que no declara `equivalent`; las de otros países apuntan a ella.
        $base = $page['equivalent'] ?? $tools->search(fn (array $tool) => $tool['path'] === $page['path']);
        $same = $tools->filter(fn (array $tool, string $key) => isset($tool['country']) && ($key === $base || ($tool['equivalent'] ?? null) === $base));

        return $same->count() > 1 ? $same->mapWithKeys(fn (array $tool) => [$countries[$tool['country']]['lang'] => $tool['canonical']])->all() : [];
    }

    /** Contenido visible debajo de la herramienta. */
    public static function content(?string $path): ?array
    {
        $tool = self::findByPath($path);
        if (! $tool) {
            return null;
        }

        $all = self::all();
        $country = config('tools.countries.'.($tool['country'] ?? ''));

        return [
            'name' => $tool['name'],
            'country' => isset($tool['country']) ? ['code' => $tool['country'], 'name' => $country['name'], 'path' => $country['path']] : null,
            'otherCountries' => collect(self::alternates($tool))
                ->reject(fn (string $url) => $url === $tool['canonical'])
                ->map(function (string $url) use ($all) {
                    $other = collect($all)->firstWhere('canonical', $url);

                    return ['name' => $other['name'], 'path' => $other['path'], 'country' => config("tools.countries.{$other['country']}.name")];
                })->values()->all(),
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
            'preset' => $tool['preset'] ?? null,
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
                'markdown' => ToolMarkdown::path('/'),
                'image' => $image,
                'jsonLd' => self::homeJsonLd($home),
            ];
        }

        if ($country = self::findCountry($path)) {
            return [
                'title' => $country['title'],
                'description' => $country['description'],
                'canonical' => self::url($country['path']),
                'markdown' => ToolMarkdown::path($country['path']),
                'image' => $image,
                'lang' => $country['lang'],
                'alternates' => self::alternates($country),
                'jsonLd' => self::countryJsonLd($country, $home),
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
            'markdown' => ToolMarkdown::path($tool['path']),
            'image' => $image,
            'lang' => config('tools.countries.'.($tool['country'] ?? '').'.lang') ?? 'es',
            'alternates' => self::alternates($tool),
            'jsonLd' => self::toolJsonLd($tool, $home),
        ];
    }

    private static function homeJsonLd(array $home): array
    {
        return [
            [
                '@context' => 'https://schema.org',
                '@type' => 'WebSite',
                '@id' => $home['canonical'].'#website',
                'description' => $home['about'],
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

    private static function breadcrumbJsonLd(array $steps): array
    {
        return [
            '@context' => 'https://schema.org',
            '@type' => 'BreadcrumbList',
            'itemListElement' => collect($steps)->map(fn (array $step, int $index) => ['@type' => 'ListItem', 'position' => $index + 1, 'name' => $step[0], 'item' => $step[1]])->all(),
        ];
    }

    private static function countryJsonLd(array $country, array $home): array
    {
        $all = self::all();

        return [
            [
                '@context' => 'https://schema.org',
                '@type' => 'CollectionPage',
                'name' => $country['h1'],
                'description' => $country['summary'],
                'url' => self::url($country['path']),
                'inLanguage' => $country['lang'],
                'dateModified' => $country['updated_at'],
                'about' => ['@type' => 'Country', 'name' => $country['name']],
                'publisher' => self::organization(),
                'mainEntity' => [
                    '@type' => 'ItemList',
                    'itemListElement' => collect($country['sections'])->flatten()->map(fn (string $key, int $index) => [
                        '@type' => 'ListItem',
                        'position' => $index + 1,
                        'name' => $all[$key]['name'],
                        'url' => $all[$key]['canonical'],
                    ])->all(),
                ],
            ],
            self::faqJsonLd($country['faq']),
            self::breadcrumbJsonLd([['ToolsBox', $home['canonical']], [$country['name'], self::url($country['path'])]]),
        ];
    }

    private static function toolJsonLd(array $tool, array $home): array
    {
        $country = config('tools.countries.'.($tool['country'] ?? ''));

        return [
            [
                '@context' => 'https://schema.org',
                '@type' => 'WebApplication',
                'name' => $tool['name'],
                'description' => $tool['summary'],
                'url' => $tool['canonical'],
                'applicationCategory' => 'UtilitiesApplication',
                'operatingSystem' => 'Web',
                'inLanguage' => $country['lang'] ?? 'es',
                ...($country ? ['countriesSupported' => strtoupper($tool['country'])] : []),
                'isAccessibleForFree' => true,
                'keywords' => implode(', ', $tool['keywords']),
                'isPartOf' => ['@id' => $home['canonical'].'#website'],
                'dateModified' => $tool['updated_at'],
                'offers' => ['@type' => 'Offer', 'price' => '0', 'priceCurrency' => $country['currency'] ?? 'COP'],
                'publisher' => self::organization(),
            ],
            self::faqJsonLd($tool['faq']),
            self::breadcrumbJsonLd([
                ['ToolsBox', $home['canonical']],
                ...($country ? [[$country['name'], self::url($country['path'])]] : []),
                [$tool['name'], $tool['canonical']],
            ]),
        ];
    }

    /** HTML de la página generado en el build; vacío si aún no se ha generado. */
    public static function prerendered(?string $path): string
    {
        $path = '/'.trim((string) $path, '/');
        if ($path !== '/' && ! self::findByPath($path) && ! self::findCountry($path)) {
            return '';
        }

        $file = resource_path('prerender/'.(trim($path, '/') ?: 'home').'.html');

        return is_file($file) ? file_get_contents($file) : '';
    }
}
