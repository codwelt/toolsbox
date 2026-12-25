<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Support\Ads;
use Inertia\Inertia;

/** Aviso sobre anuncios y cookies que exige AdSense. Solo existe cuando hay anuncios. */
class AdsPolicyController extends Controller
{
    public function __invoke()
    {
        abort_unless(Ads::client(), 404);

        return Inertia::render('AdsPolicy/Index', [
            'meta' => [
                'title' => 'Publicidad y cookies | ToolsBox',
                'description' => 'Cómo funcionan los anuncios y las cookies en ToolsBox, y cómo desactivar los anuncios personalizados.',
                'canonical' => null,
                'image' => rtrim(config('tools.home.canonical'), '/').'/og-toolsbox.png',
                'jsonLd' => [],
            ],
        ]);
    }
}
