<?php

namespace App\Providers;

use App\Support\Ads;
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
            'ads' => fn () => Ads::forPath(request()->path()),
            'hasAdsPolicy' => fn () => Ads::client() !== null,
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
