<?php

namespace App\Support;

/** Lee un robots.txt con las reglas de Google: grupo más específico y coincidencia más larga. */
class RobotsTxt
{
    /** @var array<string, list<array{0: bool, 1: string}>> agente => [permitir, ruta] */
    private array $groups = [];

    /** @var list<string> */
    public array $sitemaps = [];

    public function __construct(string $content)
    {
        $agents = [];
        $readingRules = false;
        foreach (preg_split('/\r\n|\r|\n/', $content) ?: [] as $line) {
            $line = trim(explode('#', ltrim($line, "\u{FEFF}"), 2)[0]);
            if (! str_contains($line, ':')) {
                continue;
            }
            [$field, $value] = array_map('trim', explode(':', $line, 2));
            $field = strtolower($field);

            if ($field === 'sitemap') {
                $this->sitemaps[] = $value;
            } elseif ($field === 'user-agent') {
                if ($readingRules) {
                    $agents = [];
                    $readingRules = false;
                }
                $agent = strtolower($value);
                $agents[] = $agent;
                $this->groups[$agent] ??= [];
            } elseif ($field === 'allow' || $field === 'disallow') {
                $readingRules = true;
                if ($value === '') {
                    continue; // "Disallow:" vacío permite todo.
                }
                foreach ($agents as $agent) {
                    $this->groups[$agent][] = [$field === 'allow', $value];
                }
            }
        }
    }

    public function allows(string $agent, string $path): bool
    {
        $rules = $this->groups[strtolower($agent)] ?? $this->groups['*'] ?? [];
        $allowed = true;
        $longest = -1;
        foreach ($rules as [$allow, $pattern]) {
            $length = strlen($pattern);
            if ($length < $longest || ($length === $longest && ! $allow) || ! $this->matches($pattern, $path)) {
                continue;
            }
            $allowed = $allow;
            $longest = $length;
        }

        return $allowed;
    }

    private function matches(string $pattern, string $path): bool
    {
        $end = str_ends_with($pattern, '$');
        $regex = str_replace('\*', '.*', preg_quote($end ? substr($pattern, 0, -1) : $pattern, '#'));

        return preg_match("#^{$regex}".($end ? '$#' : '#'), $path) === 1;
    }
}
