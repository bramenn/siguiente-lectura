// Genera iconos de la app y pantallas de bienvenida (splash) con la identidad visual.
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const RES = path.resolve('android/app/src/main/res');

const BOOKS = `
  <g>
    <g transform="rotate(-9 46 56)">
      <rect x="36" y="30" width="19" height="52" rx="2.6" fill="#d0744a"/>
      <rect x="36" y="30" width="5.5" height="52" rx="2" fill="#a84a27"/>
      <rect x="40" y="37.5" width="11.5" height="2.4" rx="1.2" fill="#f8e3cf" opacity="0.92"/>
      <rect x="40" y="72.5" width="8.5" height="2" rx="1" fill="#f8e3cf" opacity="0.62"/>
    </g>
    <g transform="rotate(7 63 56)">
      <rect x="53" y="27" width="20" height="54" rx="2.6" fill="#e2b256"/>
      <rect x="53" y="27" width="5.5" height="54" rx="2" fill="#b6842f"/>
      <rect x="57.5" y="35" width="11.5" height="2.4" rx="1.2" fill="#3a2a10" opacity="0.7"/>
      <rect x="57.5" y="74.5" width="8.5" height="2" rx="1" fill="#3a2a10" opacity="0.5"/>
      <path d="M66 27h4.4v10.5l-2.2-2.8-2.2 2.8z" fill="#fff7ea"/>
    </g>
  </g>`;

const DEFS = `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#276856"/>
      <stop offset="1" stop-color="#143a2f"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.86" cy="0.06" r="0.75">
      <stop offset="0" stop-color="#e2b256" stop-opacity="0.38"/>
      <stop offset="1" stop-color="#e2b256" stop-opacity="0"/>
    </radialGradient>
  </defs>`;

function fullIconSvg({ round = false } = {}) {
  const clip = round
    ? `<clipPath id="shape"><circle cx="54" cy="54" r="54"/></clipPath>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 108 108">
    ${DEFS}${clip}
    <g ${round ? 'clip-path="url(#shape)"' : ''}>
      <rect width="108" height="108" fill="url(#bg)"/>
      <rect width="108" height="108" fill="url(#glow)"/>
      <circle cx="90" cy="14" r="28" fill="#e2b256" fill-opacity="0.10"/>
      <g transform="translate(54 54) scale(0.98) translate(-54 -54)">${BOOKS}</g>
    </g>
  </svg>`;
}

function foregroundSvg() {
  // Zona segura adaptativa: contenido centrado al 80 % aprox.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="432" height="432" viewBox="0 0 108 108">
    <g transform="translate(54 54) scale(0.8) translate(-54 -54)">${BOOKS}</g>
  </svg>`;
}

function splashSvg(w, h) {
  const m = Math.min(w, h);
  const iconScale = m * 0.22 / 108 * 3.2;
  const cx = w / 2, cy = h * 0.37;
  const titleSize = Math.round(m * 0.068);
  const tagSize = Math.round(m * 0.028);
  const titleY = cy + m * 0.27;
  const glyph = `<g transform="translate(${cx} ${cy}) scale(${iconScale}) translate(-54 -54)">${BOOKS}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    ${DEFS}
    <rect width="${w}" height="${h}" fill="url(#bg)"/>
    <rect width="${w}" height="${h}" fill="url(#glow)"/>
    <circle cx="${w * 0.9}" cy="${h * 0.08}" r="${m * 0.42}" fill="none" stroke="#f6efe1" stroke-opacity="0.07" stroke-width="${Math.max(1, m * 0.004)}"/>
    <circle cx="${w * 0.06}" cy="${h * 0.94}" r="${m * 0.34}" fill="none" stroke="#f6efe1" stroke-opacity="0.06" stroke-width="${Math.max(1, m * 0.004)}"/>
    ${glyph}
    <text x="${cx}" y="${titleY}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="${titleSize}" fill="#fbf6ea" letter-spacing="-0.5">Siguiente Lectura</text>
    <text x="${cx}" y="${titleY + tagSize * 1.9}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${tagSize}" fill="#e2b561" letter-spacing="${Math.round(tagSize * 0.14)}">DOS LIBROS · CERO SAGAS</text>
  </svg>`;
}

const ICON_DENSITIES = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
const FG_DENSITIES = { mdpi: 108, hdpi: 162, xhdpi: 216, xxhdpi: 324, xxxhdpi: 432 };

async function main() {
  const sharpOpts = { density: 384 };
  // Iconos legacy (cuadrados y redondos) + foreground adaptativo
  for (const [d, size] of Object.entries(ICON_DENSITIES)) {
    const dir = path.join(RES, `mipmap-${d}`);
    const full = Buffer.from(fullIconSvg());
    const round = Buffer.from(fullIconSvg({ round: true }));
    await sharp(full, sharpOpts).resize(size, size).png().toFile(path.join(dir, 'ic_launcher.png'));
    await sharp(round, sharpOpts).resize(size, size).png().toFile(path.join(dir, 'ic_launcher_round.png'));
  }
  for (const [d, size] of Object.entries(FG_DENSITIES)) {
    const dir = path.join(RES, `mipmap-${d}`);
    await sharp(Buffer.from(foregroundSvg()), sharpOpts).resize(size, size).png().toFile(path.join(dir, 'ic_launcher_foreground.png'));
  }

  // Splash: regenerar cada splash.png existente con su tamaño real
  const splashFiles = [];
  async function walk(dir) {
    for (const ent of await fs.readdir(dir, { withFileTypes: true })) {
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) await walk(p);
      else if (ent.name === 'splash.png') splashFiles.push(p);
    }
  }
  await walk(RES);
  for (const file of splashFiles) {
    const meta = await sharp(file).metadata();
    const w = meta.width || 480, h = meta.height || 320;
    const svg = Buffer.from(splashSvg(w, h));
    await sharp(svg, { density: 192 }).resize(w, h).png().toFile(file);
    console.log('splash', path.relative(RES, file), `${w}x${h}`);
  }

  // Recurso vectorial de respaldo para foreground (por si alguna densidad falta)
  const fgXml = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
    <group android:translateX="0" android:translateY="0">
        <group android:pivotX="54" android:pivotY="54" android:scaleX="0.8" android:scaleY="0.8">
            <group android:pivotX="46" android:pivotY="56" android:rotation="-9">
                <path android:fillColor="#D0744A" android:pathData="M36,30h19v52h-19z"/>
                <path android:fillColor="#A84A27" android:pathData="M36,30h5.5v52h-5.5z"/>
            </group>
            <group android:pivotX="63" android:pivotY="56" android:rotation="7">
                <path android:fillColor="#E2B256" android:pathData="M53,27h20v54h-20z"/>
                <path android:fillColor="#B6842F" android:pathData="M53,27h5.5v54h-5.5z"/>
                <path android:fillColor="#FFF7EA" android:pathData="M66,27h4.4v10.5l-2.2,-2.8l-2.2,2.8z"/>
            </group>
        </group>
    </group>
</vector>
`;
  await fs.writeFile(path.join(RES, 'drawable-v24', 'ic_launcher_foreground.xml'), fgXml);
  await fs.writeFile(path.join(RES, 'values', 'ic_launcher_background.xml'),
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#1F5C4A</color>\n</resources>\n`);
  console.log('Iconos y splash generados.');
}

main().catch((e) => { console.error(e); process.exit(1); });
