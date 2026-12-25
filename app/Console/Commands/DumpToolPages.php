<?php

namespace App\Console\Commands;

use App\Http\Middleware\HandleInertiaRequests;
use App\Support\ToolCatalog;
use Illuminate\Console\Command;
use Illuminate\Contracts\Http\Kernel;
use Illuminate\Http\Request;
use RuntimeException;

class DumpToolPages extends Command
{
    protected $signature = 'tools:pages {archivo : Ruta del JSON de salida}';

    protected $description = 'Escribe en JSON los datos de cada página para generar su HTML en el build';

    protected $hidden = true;

    public function handle(Kernel $kernel): int
    {
        $paths = ['/', ...array_column(config('tools.countries'), 'path'), ...array_column(ToolCatalog::all(), 'path')];

        $pages = collect($paths)->map(function (string $path) use ($kernel) {
            $request = Request::create($path);
            $request->headers->set('X-Inertia', 'true');
            $request->headers->set('X-Inertia-Version', app(HandleInertiaRequests::class)->version($request) ?? '');
            $response = $kernel->handle($request);

            if ($response->getStatusCode() !== 200) {
                throw new RuntimeException("La página {$path} respondió {$response->getStatusCode()}.");
            }

            return json_decode($response->getContent(), true);
        });

        file_put_contents($this->argument('archivo'), $pages->toJson(JSON_THROW_ON_ERROR));

        return self::SUCCESS;
    }
}
