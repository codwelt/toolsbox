<?php

namespace App\Services;

class ImageConverter
{
    public const FORMATS = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'tiff'];

    public const MIME_TYPES = 'image/jpeg,image/png,image/webp,image/gif,image/bmp,image/x-ms-bmp,image/tiff,image/svg+xml';

    private const READERS = [
        'image/jpeg' => 'jpeg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'image/gif' => 'gif',
        'image/bmp' => 'bmp',
        'image/x-ms-bmp' => 'bmp',
        'image/tiff' => 'tiff',
        'image/svg+xml' => 'svg',
    ];

    public function convert(string $path, string $format): string
    {
        $format = $format === 'jpg' ? 'jpeg' : $format;
        $mime = mime_content_type($path) ?: '';
        $reader = self::READERS[$mime] ?? throw new \InvalidArgumentException('Formato de imagen no compatible.');

        $source = new \Imagick;
        if ($reader === 'svg') {
            $this->assertSafeSvg((string) file_get_contents($path));
            $source->setBackgroundColor(new \ImagickPixel('transparent'));
        }
        // El prefijo evita que Imagick elija otro intérprete según el contenido.
        $source->readImage("{$reader}:{$path}");

        $animated = $source->getNumberImages() > 1 && in_array($format, ['gif', 'webp'], true);
        if ($animated) {
            $image = $source->coalesceImages();
            foreach ($image as $frame) {
                $frame->setImageFormat($format);
            }
            $image->setFormat($format);

            return $image->getImagesBlob();
        }

        $source->setFirstIterator();
        $image = $source->getImage();
        if (in_array($format, ['jpeg', 'bmp'], true)) {
            $image = self::flattenOnWhite($image);
        }
        $image->setImageFormat($format);
        if (in_array($format, ['jpeg', 'webp'], true)) {
            $image->setImageCompressionQuality(90);
        }

        return $image->getImageBlob();
    }

    /** JPG y BMP no admiten transparencia: sin esto el fondo sale negro. */
    public static function flattenOnWhite(\Imagick $image): \Imagick
    {
        $image->setImageBackgroundColor(new \ImagickPixel('white'));

        return $image->mergeImageLayers(\Imagick::LAYERMETHOD_FLATTEN);
    }

    public static function mime(string $format): string
    {
        return $format === 'jpg' ? 'image/jpeg' : "image/{$format}";
    }

    /** Rechaza SVG que intentan leer archivos o direcciones externas. */
    private function assertSafeSvg(string $svg): void
    {
        $external = '/<!ENTITY|<\?xml-stylesheet|@import|<(?:\w+:)?(?:script|foreignObject)\b'
            .'|(?:href|src)\s*=\s*["\']\s*(?!#|data:image\/(?:png|jpe?g|gif|webp);)[^"\'\s]'
            .'|url\(\s*["\']?\s*(?!#|["\']?\s*#)[^)\s]/i';

        // Los enlaces normales (<a href>) no se cargan al dibujar.
        $withoutLinks = preg_replace('/<(?:\w+:)?a\b[^>]*>/i', '', $svg) ?? $svg;

        if (preg_match($external, $withoutLinks)) {
            throw new \InvalidArgumentException('El SVG usa recursos externos y no se puede convertir.');
        }
    }
}
