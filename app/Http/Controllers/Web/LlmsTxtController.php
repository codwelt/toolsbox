<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Support\ToolCatalog;

/** Índice en texto plano para asistentes de IA (https://llmstxt.org). */
class LlmsTxtController extends Controller
{
    public function index()
    {
        $lines = ['# ToolsBox de Codwelt', '', '> '.config('tools.home.about')];

        foreach (config('tools.categories') as $category) {
            array_push($lines, '', '## '.$category['label'], '');
            foreach ($category['items'] as $tool) {
                $lines[] = "- [{$tool['name']}]({$tool['canonical']}): {$tool['summary']} ".ToolCatalog::PROCESSING[$tool['processing']].'.';
            }
        }

        array_push($lines, '', '## Preguntas frecuentes', '');
        foreach (config('tools.home.faq') as $item) {
            array_push($lines, '### '.$item['question'], '', $item['answer'], '');
        }

        array_push($lines, '## Guías de Codwelt', '');
        foreach (ToolCatalog::homeGuides() as $group) {
            foreach ($group['guides'] as $guide) {
                $lines[] = "- [{$guide['title']}]({$guide['url']})";
            }
        }

        return response(implode("\n", $lines), 200, ['Content-Type' => 'text/plain; charset=UTF-8']);
    }
}
