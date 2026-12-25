<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Support\ToolCatalog;
use App\Support\ToolMarkdown;

/** Texto plano para asistentes de IA. Ver ToolMarkdown. */
class LlmsTxtController extends Controller
{
    public function index()
    {
        return response(ToolMarkdown::index(), 200, ['Content-Type' => 'text/plain; charset=UTF-8']);
    }

    public function full()
    {
        return $this->copy(ToolMarkdown::full(), 'text/plain', '/');
    }

    public function page(string $path)
    {
        $text = $path === 'index' ? ToolMarkdown::index() : ToolMarkdown::page($path);
        abort_if($text === null, 404);

        return $this->copy($text, 'text/markdown', $path === 'index' ? '/' : "/$path");
    }

    /** Copia de una página que ya existe: los buscadores deben mostrar la original. */
    private function copy(string $text, string $type, string $path)
    {
        return response($text, 200, [
            'Content-Type' => "$type; charset=UTF-8",
            'X-Robots-Tag' => 'noindex',
            'Link' => '<'.ToolCatalog::url($path).'>; rel="canonical"',
        ]);
    }
}
