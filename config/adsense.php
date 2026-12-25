<?php

/*
| Google AdSense. Los identificadores son públicos: van en el HTML de cada página.
| Mientras "client" esté vacío no se carga nada de Google ni se reserva espacio.
| Después de cambiarlos ejecuta "npm run build", porque el HTML de cada página se genera antes de desplegar.
*/
return [
    'enabled' => env('ADSENSE_ENABLED', true),

    // Identificador del editor, por ejemplo ca-pub-1234567890123456.
    'client' => '',

    // Número (data-ad-slot) de cada bloque de anuncios "display" creado en AdSense. Vacío: ese espacio no aparece.
    'slots' => [
        'tool' => '',    // debajo de cada herramienta
        'content' => '', // al final de la página, después de las preguntas
    ],
];
