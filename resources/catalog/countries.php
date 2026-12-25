<?php

/**
 * Portada de cada país: /colombia y /ecuador. Para agregar un país: súmalo aquí, crea sus herramientas con `country` y ejecuta `npm run build`.
 *
 * sections: herramientas por tema; deben estar todas las del país. figures: [dato, 2026, 2027]. sources: [nombre, dirección o null].
 * general: herramientas sin país que también sirven allí. REVISAR figures CADA ENERO.
 */
return [
    'co' => [
        'name' => 'Colombia',
        'path' => '/colombia',
        'lang' => 'es-CO',
        'currency' => 'COP',
        'title' => 'Herramientas para Colombia: nómina e impuestos | ToolsBox',
        'description' => 'Calculadoras y documentos con las reglas de Colombia: nómina, liquidación, retención, renta, arriendo, NIT y festivos. Gratis y sin registro.',
        'h1' => 'Calculadoras y herramientas para Colombia',
        'summary' => 'Aquí están las herramientas que usan leyes, tarifas y documentos de Colombia: nómina, liquidación, impuestos, trámites de empresa y vivienda. Son gratis, funcionan en el navegador y muestran las reglas de 2026 y 2027.',
        'sections' => [
            'Trabajo y nómina' => ['payroll_co', 'settlement_co', 'overtime_co', 'severance_co', 'service_bonus_co', 'vacation_co', 'independent_contributions'],
            'Impuestos' => ['salary_withholding', 'supplier_withholding', 'tax_return_check'],
            'Empresa y trámites' => ['nit_digit', 'ciiu_finder', 'commercial_registry', 'promissory_note', 'holiday_calendar'],
            'Vivienda y arriendo' => ['rent_increase', 'lease_contract', 'borrowing_capacity', 'deed_costs'],
        ],
        'figures' => [['Salario mínimo mensual', '$ 1.750.905', '$ 1.927.746'], ['Auxilio de transporte', '$ 249.095', '$ 294.254'], ['UVT', '$ 52.374', '$ 55.673 (propuesta)'], ['Jornada semanal desde julio', '42 horas', '42 horas'], ['Recargo dominical desde julio', '90 %', '100 %']],
        'figures_note' => 'La UVT de 2027 es la del proyecto de resolución de la DIAN.',
        'sources' => [['Decretos 1469 y 1470 de 2025 y 159 de 2026', null], ['Decretos 1985 y 1986 de 2026', null], ['Leyes 2101 de 2021 y 2466 de 2025', null]],
        'faq' => [
            ['question' => '¿Los cálculos ya usan los valores de 2027?', 'answer' => 'Sí. Puedes elegir 2026 o 2027 donde el año cambia el resultado. Usamos el salario mínimo decretado para 2027 y la Ley 2646 de 2026. Cuando un dato todavía no es definitivo, como la UVT, la herramienta lo dice junto al resultado para que lo confirmes.'],
            ['question' => '¿Puedo usar estas herramientas desde otro país?', 'answer' => 'Puedes abrirlas desde cualquier lugar, pero los resultados siguen las leyes de Colombia. Si tu empresa o tu contrato son de Ecuador, entra a la página de ese país. Las herramientas de documentos, imágenes, PDF y códigos QR no dependen del país y sirven en todos.'],
        ],
        'general' => ['quote_generator', 'payment_request', 'vat_calculator', 'qr_generator', 'whatsapp_link_generator', 'pdf_for_forms', 'pdf_merge'],
        'updated_at' => '2026-12-25',
    ],
    'ec' => [
        'name' => 'Ecuador',
        'path' => '/ecuador',
        'lang' => 'es-EC',
        'currency' => 'USD',
        'title' => 'Herramientas para Ecuador: rol, décimos y SRI | ToolsBox',
        'description' => 'Calculadoras con las reglas de Ecuador: décimos, liquidación, rol de pagos, horas extras, impuesto a la renta, retenciones del SRI, RUC y feriados.',
        'h1' => 'Calculadoras y herramientas para Ecuador',
        'summary' => 'Aquí están las herramientas que usan las reglas de Ecuador: décimos, rol de pagos, liquidación, impuesto a la renta, retenciones del SRI, RUC y feriados. Son gratis, en dólares, y muestran los valores de 2026 y 2027.',
        'sections' => [
            'Trabajo y sueldos' => ['thirteenth_ec', 'fourteenth_ec', 'settlement_ec', 'payroll_ec', 'overtime_ec', 'reserve_fund_ec', 'vacation_ec'],
            'Impuestos y SRI' => ['income_tax_ec', 'sri_withholding_ec', 'tax_id_ec'],
            'Fechas' => ['holidays_ec'],
        ],
        'figures' => [['Salario básico unificado', '$ 482', '$ 500'], ['Aporte personal al IESS', '9,45 %', '9,45 %'], ['Aporte patronal, con SECAP e IECE', '12,15 %', '12,15 %'], ['Fondos de reserva', '8,33 %', '8,33 %'], ['Fracción básica del impuesto a la renta', '$ 12.208', '$ 12.452'], ['IVA', '15 %', '15 %']],
        'figures_note' => 'El salario de 2027 es el del Decreto 538; falta el acuerdo ministerial. Para el IVA de 2027 no encontramos un decreto nuevo y suponemos que sigue la última tarifa.',
        'sources' => [['Tasas de aportación del IESS', 'https://www.iess.gob.ec/documents/13718/54965/Tasasdeaportacion.pdf'], ['Impuesto a la renta del SRI', 'https://www.sri.gob.ec/impuesto-renta'], ['Retenciones del SRI', 'https://www.sri.gob.ec/retenciones-en-la-fuente'], ['Código del Trabajo', 'https://portal.compraspublicas.gob.ec/sercop/wp-content/uploads/2026/08/CODIGO-DEL-TRABAJO.pdf']],
        'faq' => [
            ['question' => '¿De cuánto es el salario básico en 2027?', 'answer' => 'El Decreto 538 ordenó subirlo a 500 dólares desde el 1 de enero de 2027. En 2026 es de 482. Al 25 de diciembre de 2026 no encontramos publicado el acuerdo del Ministerio del Trabajo que lo formaliza, así que las herramientas avisan cuando usan ese valor.'],
            ['question' => '¿Los décimos van a pagar aporte al IESS?', 'answer' => 'La Asamblea aprobó el 23 de diciembre de 2026 una ley que lo ordena para los décimos ganados desde enero de 2027. Falta la sanción del Presidente. Mientras tanto, las calculadoras muestran los décimos completos y tienen una casilla para ver el descuento si la ley entra en vigor.'],
            ['question' => '¿Sirven para empleados del sector público?', 'answer' => 'No del todo. Los cálculos de trabajo siguen el Código del Trabajo, que aplica al sector privado. Los servidores públicos tienen otra ley, con reglas distintas para horas extras, vacaciones y salida. El impuesto a la renta, el validador de RUC y cédula y los feriados sí sirven para todos.'],
        ],
        'general' => ['quote_generator', 'receipt_generator', 'purchase_order', 'vat_calculator', 'whatsapp_link_generator', 'qr_generator', 'digital_catalog', 'pdf_for_forms', 'pdf_merge'],
        'updated_at' => '2026-12-25',
    ],
];
