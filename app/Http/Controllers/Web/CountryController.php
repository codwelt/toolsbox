<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Support\ToolCatalog;
use Illuminate\Http\Request;
use Inertia\Inertia;

/** Portada de un país: sus herramientas, sus valores del año y las que sirven en cualquier lugar. */
class CountryController extends Controller
{
    public function __invoke(Request $request)
    {
        return Inertia::render('Country/Index', ['country' => ToolCatalog::countryContent($request->path())]);
    }
}
