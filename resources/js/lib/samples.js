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

/** Negocio inventado para los ejemplos. No reemplaza los datos que la persona ya guardó. */
export function fillSampleBusiness(profile) {
    if (profile.name) return;
    Object.assign(profile, { name: 'Taller Luna', document: '900.123.456-7', phone: '300 123 4567', email: 'hola@example.com', address: 'Calle 10 # 20-30, Medellín' });
}
