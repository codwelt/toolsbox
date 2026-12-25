<?php

namespace Tests\Feature;

use Illuminate\Http\UploadedFile;
use Imagick;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\RequiresPhpExtension;
use Tests\TestCase;
use ZipArchive;

#[RequiresPhpExtension('imagick')]
class ImageToolsTest extends TestCase
{
    #[DataProvider('formats')]
    public function test_converter_writes_the_requested_format(string $target, string $expected): void
    {
        $response = $this->post('/api/tools/webp-to-png', [
            'source_type' => 'file', 'target_format' => $target, 'image' => $this->square(),
        ])->assertOk();

        $this->assertSame($expected, $this->read($response)->getImageFormat());
    }

    public static function formats(): array
    {
        return [['png', 'PNG'], ['jpg', 'JPEG'], ['webp', 'WEBP'], ['gif', 'GIF'], ['bmp', 'BMP'], ['tiff', 'TIFF']];
    }

    public function test_transparency_becomes_white_in_jpg(): void
    {
        $response = $this->post('/api/tools/webp-to-png', [
            'source_type' => 'file', 'target_format' => 'jpg', 'image' => $this->square('transparent'),
        ])->assertOk();

        $this->assertGreaterThan(250, $this->read($response)->getImagePixelColor(1, 1)->getColor()['r']);
    }

    public function test_background_remover_keeps_same_color_inside_the_object(): void
    {
        $response = $this->post('/api/tools/background-remover', ['size_mode' => 'original', 'image' => $this->square('white')])->assertOk();
        $image = $this->read($response);
        $alpha = fn (int $x, int $y) => $image->getImagePixelColor($x, $y)->getColorValue(Imagick::COLOR_ALPHA);

        $this->assertEqualsWithDelta(1.0, $alpha(intdiv($image->getImageWidth(), 2), intdiv($image->getImageHeight(), 2)), 0.05);
    }

    public function test_favicons_zip_has_every_size(): void
    {
        $zipUrl = $this->post('/api/tools/favicons', ['image' => $this->square()])->assertOk()->json('zip_url');
        $path = tempnam(sys_get_temp_dir(), 'zip');
        file_put_contents($path, base64_decode(substr($zipUrl, strpos($zipUrl, ',') + 1)));

        $zip = new ZipArchive;
        $this->assertTrue($zip->open($path));
        foreach (['favicon.ico', 'favicon-16x16.png', 'favicon-180x180.png', 'favicon-192x192.png'] as $name) {
            $this->assertNotFalse($zip->locateName($name), $name);
        }
        $zip->close();
        unlink($path);
    }

    /** Marco rojo con centro blanco sobre el fondo indicado. */
    private function square(string $background = 'white'): UploadedFile
    {
        $image = new Imagick;
        $image->newImage(120, 120, $background, 'png');
        $draw = new \ImagickDraw;
        $draw->setFillColor('red');
        $draw->rectangle(20, 20, 100, 100);
        $draw->setFillColor('white');
        $draw->rectangle(45, 45, 75, 75);
        $image->drawImage($draw);

        return UploadedFile::fake()->createWithContent('cuadro.png', $image->getImageBlob());
    }

    private function read($response): Imagick
    {
        $image = new Imagick;
        $image->readImageBlob($response->getContent());

        return $image;
    }
}
