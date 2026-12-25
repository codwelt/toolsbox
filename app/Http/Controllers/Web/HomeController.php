<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Support\ToolCatalog;
use Inertia\Inertia;

class HomeController extends Controller
{
    public function index()
    {
        return Inertia::render('Home/Index', [
            'heading' => config('tools.home.h1'),
            'about' => config('tools.home.about'),
            'faq' => config('tools.home.faq'),
            'popular' => config('tools.home.popular'),
            'guides' => ToolCatalog::homeGuides(),
        ]);
    }
}
