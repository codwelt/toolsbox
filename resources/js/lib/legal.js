/**
 * Borradores legales. Cada función devuelve [[título, texto]].
 * Colombia: Ley 1581 de 2012 (arts. 8, 14 y 15), Decreto 1377 de 2013, art. 13 (Decreto 1074 de 2015, art. 2.2.2.25.3.1),
 * y Ley 1480 de 2011, arts. 47, 50 y 51, con los cambios de la Ley 2439 de 2024 y la Sentencia C-192 de 2026.
 */
const blank = (value, label) => String(value || '').trim() || `[${label}]`;
const list = (items) => items.map((item) => `• ${item}`).join('\n');
const join = (items) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} y ${items.at(-1)}` : items[0] || '');

export const dataKinds = {
    identity: 'Identificación: nombre y documento', contact: 'Contacto: teléfono, correo y dirección', orders: 'Compras: productos, valores e historial', payment: 'Pago: medio usado y estado de la transacción',
    browsing: 'Navegación: dirección IP, dispositivo y páginas visitadas', location: 'Ubicación aproximada', messages: 'Mensajes y archivos que nos envías', images: 'Fotografías o videos',
};
export const purposes = {
    service: 'Prestar el servicio o entregar los productos solicitados', support: 'Responder consultas, quejas y reclamos', billing: 'Facturar, cobrar y llevar la contabilidad', marketing: 'Enviar promociones y novedades, si lo autorizas',
    analytics: 'Medir el uso del sitio y mejorarlo', ads: 'Mostrar anuncios relacionados con tus intereses', security: 'Prevenir fraudes y proteger el sitio', hiring: 'Evaluar hojas de vida y procesos de selección',
};
export const providers = {
    hosting: 'Alojamiento web y copias de seguridad', analytics: 'Google Analytics u otra herramienta de medición', ads: 'Google Ads, Meta u otra plataforma publicitaria', payments: 'Pasarela de pagos',
    shipping: 'Empresas de mensajería', email: 'Servicio de envío de correos', whatsapp: 'WhatsApp u otra aplicación de mensajería', accounting: 'Contador o programa de facturación',
};

export function privacyPolicy({ country, business, site, data, uses, partners, cookies, minors, sensitive, retention, since }) {
    const colombia = country === 'co';
    const name = blank(business.name, 'nombre o razón social');
    const email = blank(business.email, 'correo para datos personales');
    const chosen = (options, keys) => Object.entries(options).filter(([key]) => keys.includes(key)).map(([, label]) => label);
    const abroad = partners.some((key) => ['hosting', 'analytics', 'ads', 'email', 'whatsapp'].includes(key));
    return [
        ['Responsable del tratamiento', [`${name}`, `Identificación: ${blank(business.document, colombia ? 'NIT o cédula' : 'número de identificación')}`, `Domicilio y dirección: ${blank(business.address, 'dirección y ciudad')}`, `Correo: ${email}`, `Teléfono: ${blank(business.phone, 'teléfono')}`, ...(site.trim() ? [`Sitio web: ${site.trim()}`] : [])].join('\n')],
        ['A quién aplica', `Esta política explica cómo ${name} recolecta, usa, guarda y elimina los datos personales de sus clientes, usuarios, proveedores y visitantes.${colombia ? ' Se rige por la Ley 1581 de 2012 y las normas que la reglamentan.' : ' Se aplica junto con la ley de protección de datos vigente en nuestro país.'}`],
        ['Datos que recolectamos', list(chosen(dataKinds, data).length ? chosen(dataKinds, data) : ['[datos que recolectas]'])],
        ['Para qué los usamos', `${list(chosen(purposes, uses).length ? chosen(purposes, uses) : ['[finalidades]'])}\n\nNo usaremos los datos para fines distintos sin pedir una nueva autorización, salvo que la ley lo permita.`],
        ['Autorización', `Pedimos tu autorización previa, expresa e informada antes de recolectar tus datos, y conservamos prueba de ella. No es necesaria en los casos que la ley exceptúa. Si nos das datos de otra persona, debes contar con su permiso.`],
        ...(sensitive ? [['Datos sensibles', 'Podemos tratar datos sensibles, como los de salud, biométricos u otros que afecten la intimidad. No estás obligado a entregarlos. Te diremos cuáles son sensibles y para qué los necesitamos, y pediremos tu autorización explícita.']] : []),
        ['Menores de edad', minors ? 'Tratamos datos de niños, niñas y adolescentes solo cuando responde a su interés superior y respeta sus derechos fundamentales, con autorización de su representante legal y teniendo en cuenta la opinión del menor.' : 'Nuestros servicios no están dirigidos a menores de edad. Si descubrimos que recibimos sus datos sin autorización de su representante legal, los eliminaremos.'],
        ['Con quién los compartimos', `${partners.length ? `Usamos proveedores que tratan datos por encargo nuestro y solo para prestar su servicio:\n${list(chosen(providers, partners))}\n\n` : ''}No vendemos tus datos personales. Podemos entregarlos a una autoridad cuando la ley lo exija.${abroad ? ' Algunos proveedores pueden guardar datos en otros países; en ese caso exigimos condiciones de protección adecuadas y cumplimos las reglas sobre transferencia y transmisión internacional.' : ''}`],
        ...(cookies ? [['Cookies', `El sitio usa cookies necesarias para funcionar${partners.includes('analytics') || partners.includes('ads') ? ' y cookies de medición o publicidad' : ''}. Puedes borrarlas o bloquearlas desde la configuración de tu navegador; algunas funciones podrían dejar de estar disponibles.`]] : []),
        ['Tus derechos', list([
            'Conocer, actualizar y rectificar tus datos.', 'Pedir prueba de la autorización que nos diste, salvo cuando la ley no la exija.', 'Saber qué uso les hemos dado.',
            'Revocar la autorización o pedir que los eliminemos, cuando no exista un deber legal o contractual de conservarlos.', 'Acceder gratis a los datos que hayamos tratado.',
            colombia ? 'Presentar quejas ante la Superintendencia de Industria y Comercio, después de agotar la consulta o el reclamo con nosotros.' : 'Presentar quejas ante la autoridad de protección de datos de tu país.',
        ])],
        ['Cómo ejercerlos', `Escribe a ${email} con tu nombre, identificación, datos de contacto y lo que solicitas. El área encargada es ${blank(business.area, 'persona o área que atiende las solicitudes')}.\n\n${colombia
            ? 'Consultas: respondemos en máximo 10 días hábiles. Si no es posible, te diremos el motivo y la nueva fecha, que no pasará de 5 días hábiles más.\n\nReclamos: respondemos en máximo 15 días hábiles desde el día siguiente a recibirlos completos. Si no es posible, te diremos el motivo y la nueva fecha, que no pasará de 8 días hábiles más. Si falta información, te la pediremos dentro de los 5 días siguientes; si pasan 2 meses sin respuesta, se entenderá que desististe.'
            : `Responderemos dentro del plazo que fija la ley de nuestro país: ${'[plazo legal]'}.`}`],
        ['Seguridad', 'Aplicamos medidas técnicas, humanas y administrativas razonables para evitar la pérdida, la alteración o el acceso no autorizado a los datos. Si ocurre un incidente que ponga en riesgo tu información, avisaremos a la autoridad y a los afectados cuando corresponda.'],
        ['Vigencia', `Esta política rige desde el ${blank(since, 'fecha')}. Conservaremos los datos ${blank(retention, 'durante el tiempo necesario para las finalidades descritas')}, y luego los eliminaremos, salvo que la ley obligue a guardarlos más tiempo. Avisaremos los cambios importantes antes de aplicarlos.`],
    ];
}

export function termsConditions({ country, business, site, kind, payments, delivery, custom, warranty, accounts, content, returns, since }) {
    const colombia = country === 'co';
    const store = kind === 'store';
    const services = kind === 'services';
    const sells = store || services;
    const name = blank(business.name, 'nombre o razón social');
    const contact = `${blank(business.email, 'correo')} o ${blank(business.phone, 'teléfono')}`;
    return [
        ['Quiénes somos', [`${name}`, `Identificación: ${blank(business.document, colombia ? 'NIT o cédula' : 'número de identificación')}`, `Dirección de notificación: ${blank(business.address, 'dirección y ciudad')}`, `Correo: ${blank(business.email, 'correo')}`, `Teléfono: ${blank(business.phone, 'teléfono')}`].join('\n')],
        ['Aceptación', `Estos términos regulan el uso de ${blank(site, 'dirección del sitio web')}${sells ? ' y las compras que hagas en él' : ''}. Al ${sells ? 'comprar, te pediremos aceptarlos de forma expresa' : 'usar el sitio, aceptas estas condiciones'}. Si no estás de acuerdo, no debes continuar. Ninguna condición elimina los derechos que la ley te reconoce como consumidor.`],
        ...(accounts ? [['Cuentas de usuario', 'Debes dar información verdadera y cuidar tu contraseña. Avísanos si notas un uso no autorizado. Podemos suspender una cuenta que se use para fraude o que incumpla estos términos, informándote el motivo.']] : []),
        ...(sells ? [
            ['Productos y precios', `Describimos ${store ? 'las características de cada producto' : 'el alcance de cada servicio'} y mostramos el precio total con impuestos incluidos. ${store ? 'El costo de envío aparece por separado antes de pagar. ' : ''}Las ofertas valen durante el plazo anunciado o hasta agotar las unidades informadas.`],
            ['Compra y pago', `Antes de pagar verás un resumen con los ${store ? 'productos' : 'servicios'}, el precio y los gastos, para revisarlo, corregirlo o cancelarlo. Aceptamos ${join(payments.length ? payments : ['[medios de pago]'])}. ${colombia ? 'A más tardar el día calendario siguiente al pedido, te enviaremos el acuse de recibo con el tiempo de entrega y el valor exacto.' : 'Después te enviaremos una confirmación.'}`],
            [store ? 'Entrega' : 'Prestación del servicio', `El plazo es de ${blank(delivery, 'plazo de entrega')}. ${colombia ? 'Si no se acuerda otro plazo, la entrega se hará a más tardar 30 días calendario después del pedido. Si no podemos cumplir o el producto no está disponible, te avisaremos de inmediato y podrás terminar el contrato y recibir la devolución de todo lo pagado, sin retenciones, en máximo 15 días calendario.' : 'Si no podemos cumplir, te avisaremos y podrás pedir la devolución de lo pagado.'}`],
            colombia
                ? ['Derecho de retracto', `Puedes retractarte dentro de los 5 días hábiles siguientes a ${store ? 'la entrega del producto' : 'la celebración del contrato'}. Escríbenos a ${contact}. ${store ? 'Debes devolver el producto en las mismas condiciones en que lo recibiste y asumir el transporte de la devolución. ' : ''}Te devolveremos el dinero en máximo 15 días calendario desde que ejerzas el derecho y cumplas esas condiciones.\n\nLa ley exceptúa, entre otros casos, los servicios que ya empezaron con tu acuerdo, los bienes personalizados, los perecederos, los que por su naturaleza no pueden devolverse y los de uso personal.${custom ? ' Vendemos productos o servicios personalizados: te lo indicaremos antes de pagar.' : ''}`]
                : ['Cambios y devoluciones', `${blank(returns, 'plazo y condiciones para cambios y devoluciones')} Escríbenos a ${contact}. Si la ley de tu país te da un plazo mayor, se aplicará ese plazo.`],
            ...(colombia ? [['Reversión del pago', 'Si pagaste con tarjeta u otro medio electrónico, puedes pedir la reversión cuando haya fraude, una operación que no solicitaste, un producto que no recibiste, que no corresponde al pedido o que llegó defectuoso. Presenta la queja ante nosotros y avisa al emisor de tu medio de pago dentro de los 5 días hábiles siguientes a conocer el hecho o a la fecha en que debías recibir el producto.']] : []),
            ['Garantía', `${blank(warranty, 'plazo y condiciones de la garantía')}. ${colombia ? 'Si no informamos un plazo, para productos nuevos la garantía legal es de un año, y para perecederos, la fecha de vencimiento. ' : ''}Para usarla, escribe a ${contact}, describe la falla y adjunta el comprobante de compra. La garantía no cubre daños por mal uso o por no seguir las instrucciones.`],
            ['Peticiones, quejas y reclamos', `Recibimos tus solicitudes en ${contact}. Te daremos un número de radicado con fecha y hora para que puedas hacer seguimiento.${colombia ? ' También puedes acudir a la Superintendencia de Industria y Comercio: www.sic.gov.co.' : ' También puedes acudir a la autoridad de protección al consumidor de tu país.'}`],
        ] : [['Alcance del contenido', 'El contenido es informativo y puede cambiar sin aviso. No reemplaza la asesoría de un profesional para tu caso.']]),
        ...(content ? [['Contenido que publicas', 'Conservas los derechos sobre lo que publicas y nos autorizas a mostrarlo en el sitio mientras esté publicado. No subas contenido ilegal, ofensivo o que viole derechos de otros; podemos retirarlo.']] : []),
        ['Uso permitido', 'No puedes usar el sitio para actividades ilegales, intentar acceder a sistemas o datos ajenos, ni afectar su funcionamiento.'],
        ['Propiedad intelectual', `Los textos, marcas, imágenes y diseños del sitio pertenecen a ${name} o se usan con permiso. No puedes copiarlos con fines comerciales sin autorización escrita.`],
        ['Responsabilidad', 'Trabajamos para que el sitio esté disponible y sea seguro, pero puede haber interrupciones. Los enlaces a otros sitios se rigen por sus propias condiciones. Nada de esto limita la responsabilidad que la ley no permite excluir.'],
        ['Datos personales', 'Tratamos tus datos según nuestra política de privacidad, publicada en el sitio.'],
        ['Cambios y ley aplicable', `Podemos actualizar estos términos; los cambios no afectan las compras ya hechas. Rigen desde el ${blank(since, 'fecha')} y se aplican las leyes de ${colombia ? 'la República de Colombia' : '[país]'}.`],
    ];
}
