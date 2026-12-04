const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');

const host = process.argv[2] || '127.0.0.1';
const port = Number(process.argv[3] || 8876);
if (
  net.isIP(host) !== 4 ||
  !Number.isInteger(port) ||
  port < 1024 ||
  port > 65535
) {
  throw new Error('Indica una direccion IPv4 y un puerto valido.');
}
if (!/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) {
  throw new Error(
    'La descarga de pruebas solo admite una interfaz local o privada.',
  );
}
const directory = path.resolve(__dirname, '../../..', 'artifacts/mobile-v2');
const name = 'SDigitalCore-MobileV2-2.0.0-preview.7.apk';
const address = `http://${host}:${port}`;
if (!fs.existsSync(path.join(directory, name)))
  throw new Error('Primero genera la APK con npm run mobile:v2:build.');
const html = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Probar SDigitalCore V2</title><style>
*{box-sizing:border-box}body{margin:0;background:#f6f7fb;color:#101828;font:16px/1.6 system-ui,sans-serif}main{max-width:650px;margin:60px auto;padding:28px}article{background:#fff;border:1px solid #eaecf0;border-radius:28px;padding:32px}small{color:#4f46e5;font-weight:700;letter-spacing:1px}h1{font-size:36px;line-height:1.15;letter-spacing:-1px}p,li{color:#667085}a.primary{display:block;background:#4f46e5;color:#fff;border-radius:16px;padding:16px;text-align:center;font-weight:700;text-decoration:none}img{display:block;max-width:240px;width:100%;margin:24px auto}footer{font-size:13px;color:#667085;margin-top:24px}li{margin:10px 0}a{color:#4f46e5}
</style><main><article><small>ANDROID · VERSIÓN DE PRUEBA</small><h1>SDigitalCore<br>Mobile V2</h1><p>Instálala junto a tu aplicación actual y prueba la nueva experiencia.</p><a class="primary" href="/download.apk">Descargar APK de prueba</a><img src="/qr.png" alt="Escanea este código desde un teléfono conectado a la misma red Wi-Fi"><ol><li>Abre la descarga en tu Android e instala <strong>SDigitalCore V2</strong>.</li><li>Elige <strong>Explorar modo demo</strong> para probar QC, fotos, borradores y temas con datos ficticios.</li><li>Elige <strong>Conectar mi cuenta</strong> para iniciar sesión, consultar IMEIs y abrir los módulos nativos autorizados.</li></ol><p>Novedad: revisión nativa de Control de Calidad con checklist, grado, batería, observaciones, fotos e historial del revisor. Abre Trabajo → Control de Calidad con tu cuenta para revisar los equipos que tienes asignados. Las aprobaciones y los pagos siguen en la web.</p><footer>2.0.0-preview.7 · ARM64 y x86_64 · Firma de prueba<br>La descarga local requiere estar en la misma red Wi-Fi que la PC. La APK instalada funciona sin la PC encendida.<br><a href="/download.apk.sha256">Ver SHA-256</a></footer></article></main></html>`;
const routes = new Map([
  [
    '/download.apk',
    {
      file: name,
      type: 'application/vnd.android.package-archive',
      attachment: true,
    },
  ],
  [
    '/download.apk.sha256',
    { file: `${name}.sha256`, type: 'text/plain; charset=utf-8' },
  ],
  ['/qr.png', { file: 'download-qr.png', type: 'image/png' }],
]);
const server = http.createServer((request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405).end();
    return;
  }
  const pathname = new URL(request.url, address).pathname;
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  if (pathname === '/') {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    response.end(request.method === 'HEAD' ? undefined : html);
    return;
  }
  const entry = routes.get(pathname);
  if (!entry) {
    response.writeHead(404).end('No encontrado');
    return;
  }
  const file = path.join(directory, entry.file);
  if (!fs.existsSync(file)) {
    response.writeHead(404).end();
    return;
  }
  response.setHeader('Content-Type', entry.type);
  response.setHeader('Content-Length', fs.statSync(file).size);
  if (entry.attachment)
    response.setHeader('Content-Disposition', `attachment; filename="${name}"`);
  response.writeHead(200);
  if (request.method === 'HEAD') response.end();
  else fs.createReadStream(file).pipe(response);
});
server.listen(port, host, async () => {
  try {
    await require('qrcode').toFile(
      path.join(directory, 'download-qr.png'),
      address,
      { width: 360, margin: 2 },
    );
  } catch {
    console.error(
      'No se pudo generar el QR. La descarga directa sigue disponible.',
    );
  }
  console.log(`Descarga local: ${address}`);
});
