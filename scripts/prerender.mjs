// Genera resources/prerender/*.html: el HTML que cada página muestra antes de ejecutar JavaScript.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'resources/prerender');
const { renderPage } = await import(path.join(root, 'bootstrap/ssr/ssr.js'));

const pagesFile = path.join(root, 'bootstrap/ssr/pages.json');
execFileSync(process.env.PHP_BINARY || 'php', ['artisan', 'tools:pages', pagesFile], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] });
const pages = JSON.parse(fs.readFileSync(pagesFile, 'utf8'));

const files = new Map();
for (const page of pages) {
    const html = await renderPage(page);
    if (!/<h1[\s>]/.test(html)) {
        throw new Error(`La página ${page.url} se generó sin H1.`);
    }
    files.set(`${page.url.replace(/^\/|\/$/g, '') || 'home'}.html`, html.replace(/<!--.*?-->/gs, ''));
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
files.forEach((html, name) => {
    const file = path.join(outDir, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, html);
});
console.log(`HTML generado para ${files.size} páginas.`);
