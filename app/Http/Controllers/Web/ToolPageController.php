<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Support\ToolCatalog;
use Illuminate\Http\Request;
use Inertia\Inertia;

/** Muestra las herramientas que solo necesitan su página: el catálogo indica el componente. */
class ToolPageController extends Controller
{
    public function __invoke(Request $request)
    {
        return Inertia::render(ToolCatalog::findByPath($request->path())['component']);
    }
}
