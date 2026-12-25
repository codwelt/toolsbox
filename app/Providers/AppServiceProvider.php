<?php

namespace App\Providers;

use App\Support\ToolCatalog;
use Illuminate\Support\ServiceProvider;
use Inertia\Inertia;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Inertia::share([
            'meta' => fn () => ToolCatalog::meta(request()->path()),
            'toolContent' => fn () => ToolCatalog::content(request()->path()),
            'toolCategories' => fn () => collect(config('tools.categories', []))
                ->map(fn (array $category, string $key) => [
                    'key' => $key,
                    'label' => $category['label'],
                    'items' => collect($category['items'] ?? [])
                        ->map(fn (array $tool, string $toolKey) => [
                            'key' => $toolKey,
                            'name' => $tool['name'],
                            'path' => $tool['path'],
                            'icon' => $tool['icon'],
                            'description' => $tool['description'],
                        ])
                        ->values(),
                ])
                ->values(),
        ]);
    }
}
