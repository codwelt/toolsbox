const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/** Carga la imagen; falla (en lugar de quedarse esperando) si el archivo está dañado. */
export function loadImage(file) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const image = new Image();
        image.onload = () => resolve({ image, release: () => URL.revokeObjectURL(url) });
        image.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('IMAGE_NOT_READABLE'));
        };
        image.src = url;
    });
}

/**
 * Exporta el canvas en el tipo pedido. El navegador solo escribe JPG, PNG y WebP:
 * con otros tipos devuelve PNG, por eso la extensión sale del resultado real.
 */
export function exportCanvas(canvas, type, quality) {
    return new Promise((resolve, reject) => {
        canvas.toBlob(
            (blob) =>
                blob
                    ? resolve({ blob, extension: EXTENSIONS[blob.type] || 'png' })
                    : reject(new Error('IMAGE_NOT_EXPORTABLE')),
            EXTENSIONS[type] ? type : 'image/png',
            quality
        );
    });
}
