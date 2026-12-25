import { createCanvas } from './images';

/** Archivos de ejemplo hechos en el momento, para probar una herramienta sin buscar uno propio. */
const toFile = (canvas, name, type = 'image/jpeg') => new Promise((resolve) => canvas.toBlob((blob) => resolve(new File([blob], name, { type, lastModified: 1 })), type, 0.95));

function mug(context, scale) {
    const s = (value) => value * scale;
    context.fillStyle = 'rgba(60, 35, 20, 0.28)';
    context.beginPath();
    context.ellipse(s(820), s(905), s(300), s(38), 0, 0, Math.PI * 2);
    context.fill();
    context.lineWidth = s(46);
    context.strokeStyle = '#0a6b75';
    context.beginPath();
    context.ellipse(s(1010), s(660), s(110), s(130), 0, -1.35, 1.45);
    context.stroke();
    const body = context.createLinearGradient(s(560), 0, s(1020), 0);
    body.addColorStop(0, '#0b4f5c');
    body.addColorStop(0.35, '#17939d');
    body.addColorStop(1, '#083f4a');
    context.fillStyle = body;
    context.beginPath();
    context.moveTo(s(560), s(450));
    context.lineTo(s(600), s(860));
    context.quadraticCurveTo(s(790), s(930), s(980), s(860));
    context.lineTo(s(1020), s(450));
    context.fill();
    context.fillStyle = '#d9f1ee';
    context.beginPath();
    context.ellipse(s(790), s(450), s(230), s(58), 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#4a2512';
    context.beginPath();
    context.ellipse(s(790), s(456), s(205), s(45), 0, 0, Math.PI * 2);
    context.fill();
}

/** Una taza sobre una mesa: tiene fondo, sombras y un objeto claro para recortar. */
export function sampleImage(name = 'foto-de-ejemplo.jpg') {
    const { canvas, context } = createCanvas(1600, 1100);
    const wall = context.createLinearGradient(0, 0, 1600, 800);
    wall.addColorStop(0, '#ffe2b8');
    wall.addColorStop(1, '#f6a97a');
    context.fillStyle = wall;
    context.fillRect(0, 0, 1600, 1100);
    context.fillStyle = 'rgba(255, 255, 255, 0.35)';
    context.beginPath();
    context.arc(1280, 260, 170, 0, Math.PI * 2);
    context.fill();
    const table = context.createLinearGradient(0, 780, 0, 1100);
    table.addColorStop(0, '#b06a3b');
    table.addColorStop(1, '#8a4c25');
    context.fillStyle = table;
    context.fillRect(0, 780, 1600, 320);
    mug(context, 1);
    return toFile(canvas, name);
}

export async function sampleImages() {
    const { canvas, context } = createCanvas(1200, 1500);
    const sky = context.createLinearGradient(0, 0, 0, 1500);
    sky.addColorStop(0, '#0b4f5c');
    sky.addColorStop(0.7, '#7fd3c6');
    context.fillStyle = sky;
    context.fillRect(0, 0, 1200, 1500);
    [['#0f7f82', 820, 260], ['#0a5a63', 1000, 180], ['#062a33', 1180, 120]].forEach(([fill, y, height], layer) => {
        context.fillStyle = fill;
        context.beginPath();
        context.moveTo(0, 1500);
        for (let x = 0; x <= 1200; x += 20) context.lineTo(x, y - height * Math.sin(x / (190 + layer * 60) + layer * 2) * 0.6);
        context.lineTo(1200, 1500);
        context.fill();
    });
    context.fillStyle = '#fbbf24';
    context.beginPath();
    context.arc(860, 330, 90, 0, Math.PI * 2);
    context.fill();
    return [await sampleImage(), await toFile(canvas, 'paisaje-de-ejemplo.jpg')];
}

/** Fachada y sala dibujadas, para probar la ficha de un inmueble. */
export async function sampleHome() {
    const front = createCanvas(1600, 1100);
    const paint = (context) => (color, x, y, w, h) => {
        context.fillStyle = color;
        context.fillRect(x, y, w, h);
    };
    const disc = (context, color, x, y, radius) => {
        context.fillStyle = color;
        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2);
        context.fill();
    };
    let box = paint(front.context);
    const sky = front.context.createLinearGradient(0, 0, 0, 900);
    sky.addColorStop(0, '#8fd0ea');
    sky.addColorStop(1, '#e9f6f4');
    box(sky, 0, 0, 1600, 1100);
    disc(front.context, '#fbd56b', 1370, 190, 85);
    box('#9fb9bd', 60, 420, 300, 520);
    box('#b4c9cb', 1260, 340, 280, 600);
    box('#f4efe6', 440, 150, 720, 790);
    box('#0a6b75', 440, 120, 720, 40);
    for (let floor = 0; floor < 4; floor += 1) {
        [500, 730, 960].forEach((x, column) => {
            const y = 200 + floor * 175;
            if (floor === 3 && column === 1) return;
            box('#35606b', x, y, 140, 105);
            box('#8cc3cf', x + 8, y + 8, 58, 89);
            box('#a9d6de', x + 74, y + 8, 58, 89);
            if (floor < 3) box('#c98a4b', x - 14, y + 105, 168, 12);
        });
    }
    box('#7a4a26', 745, 760, 110, 180);
    disc(front.context, '#fbd56b', 838, 855, 6);
    box('#6fae6a', 0, 930, 1600, 170);
    box('#d8d3c8', 715, 935, 170, 165);
    [[230, 800, 100], [1230, 810, 95], [1420, 830, 80]].forEach(([x, y, radius]) => {
        box('#7a4a26', x - 11, y, 22, 150);
        disc(front.context, '#2f7d4f', x, y, radius);
        disc(front.context, '#3f9a63', x - radius * 0.3, y - radius * 0.35, radius * 0.6);
    });

    const room = createCanvas(1600, 1100);
    box = paint(room.context);
    box('#f3e9da', 0, 0, 1600, 760);
    box('#c79a68', 0, 760, 1600, 340);
    box('#ffffff', 0, 742, 1600, 18);
    box('#ffffff', 180, 130, 520, 430);
    box('#9ad3e6', 200, 150, 230, 390);
    box('#9ad3e6', 450, 150, 230, 390);
    box('#6fae6a', 200, 440, 230, 100);
    box('#6fae6a', 450, 460, 230, 80);
    box('#0a6b75', 980, 170, 300, 210);
    disc(room.context, '#fbd56b', 1130, 275, 60);
    box('#d9c7ae', 420, 900, 860, 120);
    box('#17818c', 780, 540, 640, 200);
    box('#0f6d78', 740, 640, 720, 190);
    box('#2496a1', 800, 640, 290, 90);
    box('#2496a1', 1110, 640, 290, 90);
    box('#fbbf24', 820, 590, 110, 100);
    box('#7a4a26', 760, 830, 24, 50);
    box('#7a4a26', 1416, 830, 24, 50);
    box('#8a5a34', 520, 850, 200, 22);
    box('#8a5a34', 540, 872, 16, 90);
    box('#8a5a34', 684, 872, 16, 90);
    box('#b5543c', 90, 730, 110, 130);
    [[145, 640, 80], [95, 690, 55], [195, 690, 55]].forEach(([x, y, radius]) => disc(room.context, '#2f7d4f', x, y, radius));
    return [await toFile(front.canvas, 'fachada-de-ejemplo.jpg'), await toFile(room.canvas, 'sala-de-ejemplo.jpg')];
}

/** Logo sobre fondo transparente. */
export function sampleLogo() {
    const { canvas, context } = createCanvas(512, 512);
    context.fillStyle = '#0a6b75';
    context.beginPath();
    context.arc(256, 256, 240, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#fbbf24';
    context.font = '800 300px Arial, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('T', 256, 276);
    return toFile(canvas, 'logo-de-ejemplo.png', 'image/png');
}

/** PDF de varias páginas con texto y una foto. */
export async function samplePdf(name = 'documento-de-ejemplo.pdf', count = 3) {
    const { PDFDocument, StandardFonts, rgb } = await import('@cantoo/pdf-lib');
    const pdf = await PDFDocument.create();
    const [bold, regular] = await Promise.all([pdf.embedFont(StandardFonts.HelveticaBold), pdf.embedFont(StandardFonts.Helvetica)]);
    const photo = await pdf.embedJpg(await (await sampleImage()).arrayBuffer());
    const title = name.replace(/\.pdf$/, '').replace(/-/g, ' ');
    for (let index = 1; index <= count; index++) {
        const page = pdf.addPage([612, 792]);
        page.drawRectangle({ x: 0, y: 712, width: 612, height: 80, color: rgb(0.04, 0.31, 0.36) });
        page.drawText(title.charAt(0).toUpperCase() + title.slice(1), { x: 48, y: 742, size: 22, font: bold, color: rgb(1, 1, 1) });
        page.drawText(`Página ${index}`, { x: 48, y: 670, size: 16, font: bold });
        if (index % 2) page.drawImage(photo, { x: 48, y: 330, width: 460, height: 316 });
        const top = index % 2 ? 295 : 640;
        ['Este archivo es un ejemplo para que pruebes la herramienta.', 'Cuando quieras, cámbialo por tu propio documento.'].forEach((line, row) => page.drawText(line, { x: 48, y: top - row * 20, size: 12, font: regular }));
        page.drawText('Firma: ______________________________', { x: 48, y: 110, size: 12, font: regular });
    }
    return new File([await pdf.save()], name, { type: 'application/pdf' });
}

/** Certificado inventado con el aspecto y el peso de un escaneo del celular: para mostrar cuánto se puede reducir. */
export async function sampleScan(name = 'certificado-escaneado.pdf') {
    const { PDFDocument } = await import('@cantoo/pdf-lib');
    const { canvas, context } = createCanvas(1700, 2200);
    context.fillStyle = '#f3f0e8';
    context.fillRect(0, 0, 1700, 2200);
    context.fillStyle = '#0b4f5c';
    context.font = 'bold 60px sans-serif';
    context.fillText('Certificado de ejemplo', 170, 260);
    context.fillStyle = '#2b2b30';
    context.font = '34px sans-serif';
    const lines = ['Este documento es inventado y sirve para probar la herramienta.', 'Imita una hoja escaneada con el teléfono: parece simple, pero pesa', 'mucho, porque guarda cada mancha y cada sombra del papel.', '', 'Al comprimirla, el texto debe seguir viéndose claro. Si se lee bien', 'aquí, también se leerá en el formulario donde la vas a subir.'];
    lines.forEach((line, row) => context.fillText(line, 170, 420 + row * 62));
    context.fillText('Firma: ______________________________', 170, 1900);
    // El grano del papel es lo que hace pesado un escaneo.
    const paper = context.getImageData(0, 0, 1700, 2200);
    for (let index = 0; index < paper.data.length; index += 4) {
        const grain = (Math.random() - 0.5) * 22;
        for (let channel = 0; channel < 3; channel++) paper.data[index + channel] += grain;
    }
    context.putImageData(paper, 0, 0);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    const pdf = await PDFDocument.create();
    pdf.addPage([612, 792]).drawImage(await pdf.embedJpg(await blob.arrayBuffer()), { x: 0, y: 0, width: 612, height: 792 });
    return new File([await pdf.save()], name, { type: 'application/pdf' });
}

/** Negocio inventado para los ejemplos. No reemplaza los datos que la persona ya guardó. */
export function fillSampleBusiness(profile) {
    if (profile.name) return;
    Object.assign(profile, { name: 'Taller Luna', document: '900.123.456-7', phone: '300 123 4567', email: 'hola@example.com', address: 'Calle 10 # 20-30, Medellín' });
}
