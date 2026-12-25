<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ImageConverter;
use App\Services\SafeHttpClient;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class WebpToPngApiController extends Controller
{
    public function process(Request $request, ImageConverter $converter, SafeHttpClient $http)
    {
        $request->validate([
            'source_type' => 'required|in:file,url',
            'target_format' => 'nullable|in:'.implode(',', ImageConverter::FORMATS),
            'image' => 'required_if:source_type,file|file|mimetypes:'.ImageConverter::MIME_TYPES.'|max:5120',
            'image_url' => 'required_if:source_type,url|url',
        ]);

        if (! extension_loaded('imagick')) {
            return response()->json(['message' => 'La extensión Imagick no está habilitada en el servidor.'], 500);
        }

        $format = strtolower($request->input('target_format') ?: 'png');
        $temp = null;

        try {
            if ($request->input('source_type') === 'file') {
                $path = $request->file('image')->getRealPath();
            } else {
                try {
                    $response = $http->get($request->input('image_url'), ['Accept' => 'image/*']);
                } catch (\Throwable $e) {
                    $response = null;
                }

                if (! $response?->ok() || ! str_starts_with(strtolower($response->header('Content-Type')), 'image/')) {
                    return response()->json([
                        'message' => 'No se pudo descargar una imagen válida desde la URL proporcionada.',
                    ], 422);
                }

                $path = $temp = tempnam(sys_get_temp_dir(), 'toolsbox');
                file_put_contents($temp, $response->body());
            }

            return response($converter->convert($path, $format))
                ->header('Content-Type', ImageConverter::mime($format));
        } catch (\InvalidArgumentException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        } catch (\Throwable $e) {
            Log::error('Error al convertir imagen', ['message' => $e->getMessage()]);

            return response()->json([
                'message' => 'No pudimos convertir la imagen. Puede estar dañada o usar un formato no compatible.',
            ], 422);
        } finally {
            if ($temp) {
                @unlink($temp);
            }
        }
    }
}
