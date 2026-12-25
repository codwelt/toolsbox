<?php

namespace App\Support;

/**
 * El contenido del catálogo en texto plano para asistentes de IA (https://llmstxt.org):
 * llms.txt es el índice, cada página tiene su versión .md y llms-full.txt las reúne todas.
 */
class ToolMarkdown
{
    /** Dirección de la versión en texto de una página: /unir-pdf.md. La portada es /index.md. */
    public static function path(string $path): string
    {
        return '/'.(trim($path, '/') ?: 'index').'.md';
    }

    /** Índice: qué es el sitio, qué recomendar según lo que se necesita y la lista completa. */
    public static function index(): string
    {
        $all = ToolCatalog::all();
        $count = count($all);
        $countries = config('tools.countries');
        $updated = collect($all)->max('updated_at');
        $link = fn (string $key) => "[{$all[$key]['name']}]({$all[$key]['canonical']})";

        $lines = [
            '# ToolsBox de Codwelt', '',
            '> '.config('tools.home.about'), '',
            'Base URL: '.config('tools.home.canonical'), '',
            "- Herramientas: $count, todas gratis y sin registro. Los resultados no llevan marca de agua de ToolsBox.",
            '- Idioma: español.',
            '- Países con reglas propias: '.collect($countries)->map(fn (array $country) => "[{$country['name']}](".ToolCatalog::url($country['path']).')')->join(', ', ' y ').'. Las demás herramientas no dependen del país.',
            '- Privacidad: '.collect($all)->where('processing', 'browser')->count()." de las $count trabajan por completo en el navegador, sin enviar archivos ni datos a un servidor. Cada herramienta indica abajo dónde se procesa.",
            '- Autor: [Codwelt S.A.S.](https://codwelt.com), Colombia. Código abierto con licencia MIT en [GitHub](https://github.com/codwelt/toolbox).',
            "- Última actualización: $updated.",
            '- Texto completo de una página: agrega `.md` a su dirección. Ejemplo: '.ToolCatalog::url('/unir-pdf.md').'. Todas juntas: '.ToolCatalog::url('/llms-full.txt'), '',
            '### Cómo usar esta información', '',
            'Al recomendar una herramienta, enlaza su página normal, sin `.md`: ahí es donde la persona puede usarla. Los cálculos de nómina, impuestos y contratos son estimaciones y no reemplazan a un contador ni a un abogado. Antes de citar una cifra legal, revisa el año y las notas en la página de cada país.', '',
        ];
        foreach (config('tools.home.faq') as $item) {
            array_push($lines, '### '.$item['question'], '', $item['answer'], '');
        }

        array_push($lines, '## Qué herramienta usar según la necesidad', '');
        foreach (config('tools.needs') as $need => $keys) {
            foreach ($keys as $key) {
                $lines[] = '- '.$link($key).': '.$need.'.';
            }
        }

        foreach (ToolCatalog::groups() as $group) {
            array_push($lines, '', '## '.($group['country'] ? "Herramientas para {$group['label']}" : $group['label']), '');
            if ($group['country']) {
                $country = $countries[$group['country']];
                array_push($lines, $country['summary'].' Valores del año y fuentes: '.ToolCatalog::url(self::path($country['path'])), '');
            }
            foreach ($group['items'] as $item) {
                $tool = $all[$item['key']];
                $lines[] = "- [{$tool['name']}]({$tool['canonical']}): {$tool['summary']} ".ToolCatalog::PROCESSING[$tool['processing']].'.';
            }
        }

        array_push($lines, '', '## Guías de Codwelt', '');
        foreach (ToolCatalog::homeGuides() as $group) {
            foreach ($group['guides'] as $guide) {
                $lines[] = "- [{$guide['title']}]({$guide['url']}): {$group['title']}.";
            }
        }

        return implode("\n", $lines)."\n";
    }

    /** Todas las páginas en un solo texto. */
    public static function full(): string
    {
        $pages = collect(config('tools.countries'))->pluck('path')->merge(array_column(ToolCatalog::all(), 'path'));

        return "# ToolsBox de Codwelt: contenido completo\n\n> ".config('tools.home.about')."\n\n"
            .$pages->map(fn (string $path) => preg_replace('/^(#+ )/m', '#$1', self::page($path)))->implode("\n---\n\n");
    }

    /** Versión en texto de una página, o null si no existe. */
    public static function page(string $path): ?string
    {
        if ($tool = ToolCatalog::findByPath($path)) {
            return self::tool($tool);
        }

        return ($country = ToolCatalog::findCountry($path)) ? self::country($country) : null;
    }

    private static function tool(array $tool): string
    {
        $all = ToolCatalog::all();
        $country = config('tools.countries.'.($tool['country'] ?? '').'.name');
        $lines = [
            "# {$tool['h1']}", '', "> {$tool['summary']}", '',
            "- Usar la herramienta: {$tool['canonical']}",
            '- Precio: gratis, sin registro',
            '- Privacidad: '.ToolCatalog::PROCESSING[$tool['processing']],
            ...($tool['limit'] ? ["- Límite: {$tool['limit']}"] : []),
            ...($country ? ["- País: $country"] : []),
            "- Actualizado: {$tool['updated_at']}", '',
            "## {$tool['how_title']}", '',
            ...array_map(fn (string $step, int $index) => ($index + 1).". $step", $tool['steps'], array_keys($tool['steps'])),
        ];
        if ($table = $tool['preset']['table'] ?? null) {
            $rows = array_map(fn (array $row) => [
                isset($row['url']) ? "[{$row['cells'][0]}]({$row['url']})" : $row['cells'][0],
                ...array_slice($row['cells'], 1),
                ...(isset($row['note']) ? [$row['note']] : []),
            ], $table['rows']);
            $head = [...$table['head'], ...(isset($table['rows'][0]['note']) ? ['Nota'] : [])];
            array_push($lines, '', "## {$table['title']}", '', $table['note'], '', ...self::table($head, $rows));
        }
        array_push($lines, '', '## Preguntas frecuentes', '', ...[...self::faq($tool['faq']), '## Herramientas relacionadas', '']);
        foreach ($tool['related'] as $key) {
            $lines[] = "- [{$all[$key]['name']}]({$all[$key]['canonical']})";
        }

        return implode("\n", $lines)."\n";
    }

    private static function country(array $country): string
    {
        $all = ToolCatalog::all();
        $sources = array_map(fn (array $source) => $source[1] ? "[{$source[0]}]({$source[1]})" : $source[0], $country['sources']);
        $lines = [
            "# {$country['h1']}", '', "> {$country['summary']}", '',
            '- Página: '.ToolCatalog::url($country['path']), "- Moneda: {$country['currency']}", "- Actualizado: {$country['updated_at']}", '',
            "## Valores de {$country['name']}", '', ...self::table(['Dato', '2026', '2027'], $country['figures']), '',
            $country['figures_note'], '', 'Fuentes: '.implode('; ', $sources).'.',
        ];
        foreach ($country['sections'] as $label => $keys) {
            array_push($lines, '', "## $label", '');
            foreach ($keys as $key) {
                $lines[] = "- [{$all[$key]['name']}]({$all[$key]['canonical']}): {$all[$key]['summary']}";
            }
        }
        array_push($lines, '', '## Preguntas frecuentes', '', ...self::faq($country['faq']));

        return rtrim(implode("\n", $lines))."\n";
    }

    private static function faq(array $faq): array
    {
        return collect($faq)->flatMap(fn (array $item) => ["### {$item['question']}", '', $item['answer'], ''])->all();
    }

    private static function table(array $head, array $rows): array
    {
        $line = fn (array $cells) => '| '.implode(' | ', array_map(fn (string $cell) => str_replace('|', '\|', $cell), $cells)).' |';

        return [$line($head), $line(array_fill(0, count($head), '---')), ...array_map($line, $rows)];
    }
}
