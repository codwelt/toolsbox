<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Support\ToolCatalog;

class SitemapController extends Controller
{
    public function index()
    {
        $home = config('tools.home');

        $urls = collect(ToolCatalog::all())
            ->map(fn (array $tool) => ['loc' => $tool['canonical'], 'lastmod' => $tool['updated_at']])
            ->prepend(['loc' => $home['canonical'], 'lastmod' => $home['updated_at']])
            ->values()
            ->merge(collect(config('tools.countries'))->map(fn (array $country) => ['loc' => ToolCatalog::url($country['path']), 'lastmod' => $country['updated_at']])->values());

        return response()
            ->view('sitemap.index', ['urls' => $urls])
            ->header('Content-Type', 'application/xml');
    }
}
