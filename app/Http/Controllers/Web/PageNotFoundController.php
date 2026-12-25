<?php

namespace App\Http\Controllers\Web;

use Illuminate\Http\Request;
use Inertia\Inertia;

class PageNotFoundController
{
    public function __invoke(Request $request)
    {
        return Inertia::render('NotFound')->toResponse($request)->setStatusCode(404);
    }
}
