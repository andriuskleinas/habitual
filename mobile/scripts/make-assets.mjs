// Draws every icon from the same path as the website's logo (src/lib/logo.ts).
//   node scripts/make-assets.mjs
import { createRequire } from 'node:module';
import { Buffer } from 'node:buffer';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { INK, INK_FOREGROUND, LOGO_PATH, LOGO_PATH_SMALL } from '../../src/lib/logo.ts';

// sharp comes with the website's Next.js install.
const sharp = createRequire(new URL('../../package.json', import.meta.url))('sharp');
const assets = fileURLToPath(new URL('../assets/', import.meta.url));
const store = fileURLToPath(new URL('../store/', import.meta.url));
mkdirSync(assets, { recursive: true });
mkdirSync(store, { recursive: true });

/** The mark, centred, `share` of the canvas tall. */
const mark = (size, share, fill, path = LOGO_PATH) => {
  const k = (size * share) / 103;
  return `<path transform="translate(${(size - 100 * k) / 2} ${(size - 103 * k) / 2}) scale(${k})" fill="${fill}" d="${path}"/>`;
};
const svg = (w, h, body, bg) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${bg ? `<rect width="100%" height="100%" fill="${bg}"/>` : ''}${body}</svg>`,
  );
const png = (file, buffer, opaque) => {
  const img = sharp(buffer);
  return (opaque ? img.flatten({ background: INK }).removeAlpha() : img).png().toFile(file);
};

await Promise.all([
  // Apple rejects icons with transparency, and rounds the corners itself.
  png(`${assets}icon.png`, svg(1024, 1024, mark(1024, 0.53, INK_FOREGROUND), INK), true),
  // Android masks adaptive icons: everything must sit in the middle 66/108.
  png(`${assets}android-icon-foreground.png`, svg(1024, 1024, mark(1024, 0.36, INK_FOREGROUND))),
  png(`${assets}android-icon-monochrome.png`, svg(1024, 1024, mark(1024, 0.36, '#FFFFFF'))),
  // Status bar icons are drawn from the alpha channel alone.
  png(`${assets}notification-icon.png`, svg(96, 96, mark(96, 0.8, '#FFFFFF', LOGO_PATH_SMALL))),
  png(`${assets}splash-icon.png`, svg(512, 512, mark(512, 0.8, INK))),
  png(`${assets}splash-icon-dark.png`, svg(512, 512, mark(512, 0.8, INK_FOREGROUND))),
  png(`${assets}favicon.png`, svg(48, 48, mark(48, 0.62, INK_FOREGROUND, LOGO_PATH_SMALL), INK), true),
  png(`${store}play-icon-512.png`, svg(512, 512, mark(512, 0.53, INK_FOREGROUND), INK), true),
  png(
    `${store}play-feature-graphic-1024x500.png`,
    svg(
      1024,
      500,
      `<g transform="translate(-20 0)">${mark(500, 0.42, INK_FOREGROUND)}</g>` +
        `<g fill="${INK_FOREGROUND}" font-family="Helvetica Neue, Arial, sans-serif"><text x="410" y="240" font-size="76" letter-spacing="-3">Habitual</text><text x="414" y="300" font-size="31" fill="#AAB1C2">Build habits with a buddy watching</text></g>`,
      INK,
    ),
    true,
  ),
]);
console.log('Icons written to assets/ and store/.');
