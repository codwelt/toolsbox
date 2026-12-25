<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use ZipArchive;

class FaviconsApiController extends Controller
{
    private const PNG_SIZES = [16, 32, 48, 96, 180, 192];

    private const ICO_SIZES = [16, 32, 48];

    public function generate(Request $request)
    {
        $request->validate(['image' => 'required|image|max:5120']);

        if (! extension_loaded('imagick')) {
            return response()->json(['message' => 'La extensión Imagick no está habilitada en el servidor.'], 500);
        }

        $zipPath = tempnam(sys_get_temp_dir(), 'favicons');

        try {
            $source = new \Imagick($request->file('image')->getRealPath());
            $source->setFirstIterator();

            $zip = new ZipArchive;
            if ($zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
                throw new \RuntimeException('No se pudo crear el ZIP.');
            }

            $ico = new \Imagick;
            foreach (self::PNG_SIZES as $size) {
                $icon = $this->squareIcon($source, $size);
                $zip->addFromString("favicon-{$size}x{$size}.png", $icon->getImageBlob());
                if (in_array($size, self::ICO_SIZES, true)) {
                    $ico->addImage($icon);
                }
            }
            $ico->setFormat('ico');
            $zip->addFromString('favicon.ico', $ico->getImagesBlob());

            $html = $this->htmlTags();
            $zip->addFromString('codigo.html', $html);
            $zip->close();

            // El ZIP viaja en la respuesta: no queda ninguna imagen guardada en el servidor.
            return response()->json([
                'zip_url' => 'data:application/zip;base64,'.base64_encode((string) file_get_contents($zipPath)),
                'html_tags' => $html,
            ]);
        } catch (\Throwable $e) {
            report($e);

            return response()->json([
                'message' => 'No pudimos generar los favicons. La imagen puede estar dañada.',
            ], 422);
        } finally {
            @unlink($zipPath);
        }
    }

    /** Ajusta la imagen dentro de un cuadrado transparente, sin deformarla. */
    private function squareIcon(\Imagick $source, int $size): \Imagick
    {
        $image = $source->getImage();
        $image->setImageAlphaChannel(\Imagick::ALPHACHANNEL_SET);
        $image->resizeImage($size, $size, \Imagick::FILTER_LANCZOS, 1, true);

        $canvas = new \Imagick;
        $canvas->newImage($size, $size, new \ImagickPixel('transparent'), 'png');
        $canvas->compositeImage(
            $image,
            \Imagick::COMPOSITE_OVER,
            intdiv($size - $image->getImageWidth(), 2),
            intdiv($size - $image->getImageHeight(), 2)
        );

        return $canvas;
    }

    private function htmlTags(): string
    {
        return <<<'HTML'
<!-- Sube los archivos del ZIP a la raíz de tu sitio -->
<link rel="icon" type="image/x-icon" href="/favicon.ico">
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
<link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png">
<link rel="icon" type="image/png" sizes="96x96" href="/favicon-96x96.png">
<link rel="apple-touch-icon" sizes="180x180" href="/favicon-180x180.png">
<link rel="icon" type="image/png" sizes="192x192" href="/favicon-192x192.png">
HTML;
    }
}
