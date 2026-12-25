<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\OrthographyCheckerService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class OrthographyCheckerApiController extends Controller
{
    public function __construct(private OrthographyCheckerService $checker)
    {
    }

    public function check(Request $request)
    {
        $validated = $request->validate([
            'text' => ['sometimes', 'nullable', 'string', 'max:200000'],
            'url' => ['sometimes', 'nullable', 'string', 'max:2048'],
            'language' => ['sometimes', Rule::in(OrthographyCheckerService::LANGUAGES)],
            'picky' => ['sometimes', 'boolean'],
        ]);

        if (empty($validated['text']) && empty($validated['url'])) {
            return response()->json(['message' => 'Proporciona texto o una URL.'], 422);
        }

        try {
            $result = $this->checker->analyze(
                $validated['text'] ?? null,
                $validated['url'] ?? null,
                $validated['language'] ?? 'es',
                (bool) ($validated['picky'] ?? true),
            );
        } catch (\InvalidArgumentException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 500);
        } catch (\Throwable $e) {
            report($e);
            return response()->json(['message' => 'No pudimos analizar la ortografía.'], 500);
        }

        return response()->json($result);
    }
}
