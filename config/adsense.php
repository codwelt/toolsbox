<?php

/*
| Google AdSense. Los identificadores son públicos: van en el HTML de cada página.
| Mientras "client" esté vacío no se carga nada de Google ni se reserva espacio.
| Después de cambiarlos ejecuta "npm run build", porque el HTML de cada página se genera antes de desplegar.
*/
return [
    'enabled' => env('ADSENSE_ENABLED', true),

    // Identificador del editor, por ejemplo ca-pub-1234567890123456.
    'client' => 'ca-pub-9129043142527500',

    // Número (data-ad-slot) de cada bloque de anuncios "display" creado en AdSense. Vacío: ese espacio no aparece.
    'slots' => [
        'tool' => '2684304703',    // debajo de cada herramienta
        'content' => '2923977850', // al final de la página, después de las preguntas
    ],
];
