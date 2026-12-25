<?php

namespace App\Services;

class SimpleBackgroundRemover
{
    /**
     * Elimina el fondo de color uniforme conectado con los bordes
     * y redimensiona según el modo indicado.
     *
     * @param string $inputPath   Ruta absoluta al archivo original
     * @param string $outputPath  Ruta absoluta donde se guardará el PNG final
     * @param string $sizeMode    original|preset|custom
     * @param string|null $preset small|medium|large
     * @param int|null $customWidth
     * @param int|null $customHeight
     * @return void
     * @throws \RuntimeException
     */
    public function process(
        string $inputPath,
        string $outputPath,
        string $sizeMode = 'original',
        ?string $preset = null,
        ?int $customWidth = null,
        ?int $customHeight = null
    ): void {
        if (!extension_loaded('imagick')) {
            throw new \RuntimeException('La extensión Imagick no está habilitada en el servidor.');
        }

        $imagick = new \Imagick($inputPath);

        // Aseguramos canal alfa
        $imagick->setImageAlphaChannel(\Imagick::ALPHACHANNEL_SET);

        $this->clearBackground($imagick);

        // Recortamos bordes transparentes para ajustar el sujeto
        $imagick->trimImage(0);
        $imagick->setImagePage(0, 0, 0, 0);

        // Redimensionar según size_mode
        $this->resize($imagick, $sizeMode, $preset, $customWidth, $customHeight);

        // Guardamos en PNG con transparencia
        $imagick->setImageFormat('png');
        $imagick->writeImage($outputPath);

        $imagick->destroy();
    }

    /**
     * Borra el fondo entrando desde los bordes, para no perforar las zonas del
     * objeto que tienen el mismo color que el fondo.
     */
    protected function clearBackground(\Imagick $imagick): void
    {
        $fuzz = 0.10 * \Imagick::getQuantum(); // tolerancia ~10%
        $right = $imagick->getImageWidth() - 1;
        $bottom = $imagick->getImageHeight() - 1;
        $background = $imagick->getImagePixelColor(0, 0);
        $points = [
            [0, 0], [$right, 0], [0, $bottom], [$right, $bottom],
            [intdiv($right, 2), 0], [intdiv($right, 2), $bottom], [0, intdiv($bottom, 2)], [$right, intdiv($bottom, 2)],
        ];

        foreach ($points as [$x, $y]) {
            $color = $imagick->getImagePixelColor($x, $y);
            if ($color->getColorValue(\Imagick::COLOR_ALPHA) < 0.01 || ! $color->isPixelSimilar($background, 0.10)) {
                continue;
            }
            $imagick->floodFillPaintImage('transparent', $fuzz, $color, $x, $y, false, \Imagick::CHANNEL_ALL);
        }
    }

    protected function resize(
        \Imagick $imagick,
        string $sizeMode,
        ?string $preset,
        ?int $customWidth,
        ?int $customHeight
    ): void {
        if ($sizeMode === 'original') {
            return; // no hacemos resize
        }

        $width = $imagick->getImageWidth();
        $height = $imagick->getImageHeight();

        if ($sizeMode === 'preset') {
            $maxLongSide = $this->getPresetMaxLongSide($preset);

            if (!$maxLongSide) {
                return;
            }

            $longSide = max($width, $height);
            if ($longSide <= $maxLongSide) {
                return; // ya es más pequeña o igual
            }

            $ratio = $maxLongSide / $longSide;
            $newWidth = (int) round($width * $ratio);
            $newHeight = (int) round($height * $ratio);

            $imagick->resizeImage($newWidth, $newHeight, \Imagick::FILTER_LANCZOS, 1);
            return;
        }

        if ($sizeMode === 'custom') {
            // Si solo viene ancho o solo alto, mantenemos proporción
            if ($customWidth && !$customHeight) {
                $ratio = $customWidth / $width;
                $customHeight = (int) round($height * $ratio);
            } elseif ($customHeight && !$customWidth) {
                $ratio = $customHeight / $height;
                $customWidth = (int) round($width * $ratio);
            }

            if ($customWidth && $customHeight) {
                $imagick->resizeImage($customWidth, $customHeight, \Imagick::FILTER_LANCZOS, 1);
            }
        }
    }

    protected function getPresetMaxLongSide(?string $preset): ?int
    {
        return match ($preset) {
            'small'  => 800,
            'medium' => 1200,
            'large'  => 1920,
            default  => null,
        };
    }
}
