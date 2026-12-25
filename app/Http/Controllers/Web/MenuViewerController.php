<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use Inertia\Inertia;

/** Abre las cartas creadas en /menu-digital-qr: el contenido va en el enlace, después del #. No se indexa. */
class MenuViewerController extends Controller
{
    public function __invoke()
    {
        return Inertia::render('MenuViewer/Index', [
            'meta' => [
                'title' => 'Menú digital | ToolsBox',
                'description' => 'Menú digital creado con ToolsBox.',
                'canonical' => null,
                'image' => rtrim(config('tools.home.canonical'), '/').'/og-toolsbox.png',
                'jsonLd' => [],
            ],
        ]);
    }
}
