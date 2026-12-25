<?php

namespace Tests;

use Illuminate\Support\Facades\Route;

/** Las rutas de autenticación de Breeze no están publicadas: sus pruebas se omiten mientras no se activen. */
trait RequiresAuthRoutes
{
    protected function setUpRequiresAuthRoutes(): void
    {
        if (! Route::has('login')) {
            $this->markTestSkipped('Las rutas de autenticación no están activas.');
        }
    }
}
