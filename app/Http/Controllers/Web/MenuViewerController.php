<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;

/**
 * Abre las cartas de /menu-digital-qr y los catálogos de /catalogo-digital-whatsapp: el contenido va en el enlace,
 * después del #. No se indexan.
 */
class MenuViewerController extends Controller
{
    public function __invoke(Request $request)
    {
        $catalog = $request->is('ver-catalogo');

        return Inertia::render('MenuViewer/Index', [
            'kind' => $catalog ? 'catalog' : 'menu',
            'meta' => [
                'title' => $catalog ? 'Catálogo digital | ToolsBox' : 'Menú digital | ToolsBox',
                'description' => $catalog ? 'Catálogo digital creado con ToolsBox.' : 'Menú digital creado con ToolsBox.',
                'canonical' => null,
                'image' => rtrim(config('tools.home.canonical'), '/').'/og-toolsbox.png',
                'jsonLd' => [],
            ],
        ]);
    }
}
