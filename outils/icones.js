// Génère les icônes PNG de l'appli sans aucune dépendance : node outils/icones.js
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROUGE = [200, 16, 46];
const ROUGE_FONCE = [125, 10, 28];
const BLANC = [255, 255, 255];

function dansRectArrondi(x, y, x0, y0, x1, y1, r) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.min(Math.max(x, x0 + r), x1 - r);
  const cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

// Dessin du calendrier dans un repère 0..1. Renvoie [r,g,b,a] ou null (transparent).
function dessin(x, y, maskable) {
  if (!maskable && !dansRectArrondi(x, y, 0, 0, 1, 1, 0.2)) return null;
  // Pour l'icône « maskable », le dessin est réduit pour rester dans la zone sûre.
  const k = maskable ? 0.78 : 1;
  const u = (x - 0.5) / k + 0.5, v = (y - 0.5) / k + 0.5;
  // anneaux
  if (dansRectArrondi(u, v, 0.33, 0.18, 0.40, 0.36, 0.035) || dansRectArrondi(u, v, 0.60, 0.18, 0.67, 0.36, 0.035)) return BLANC;
  if (dansRectArrondi(u, v, 0.20, 0.26, 0.80, 0.82, 0.07)) {
    if (v < 0.42) return ROUGE_FONCE;
    // grille de jours 3 x 2
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 2; j++) {
        const x0 = 0.29 + i * 0.155, y0 = 0.49 + j * 0.15;
        if (dansRectArrondi(u, v, x0, y0, x0 + 0.11, y0 + 0.10, 0.02)) return ROUGE;
      }
    }
    return BLANC;
  }
  return ROUGE;
}

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function bloc(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function png(taille, maskable) {
  const SS = 4; // sur-échantillonnage pour lisser les bords
  const brut = Buffer.alloc(taille * (taille * 4 + 1));
  for (let py = 0; py < taille; py++) {
    brut[py * (taille * 4 + 1)] = 0;
    for (let px = 0; px < taille; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const c = dessin((px + (sx + 0.5) / SS) / taille, (py + (sy + 0.5) / SS) / taille, maskable);
          if (c) { r += c[0]; g += c[1]; b += c[2]; a++; }
        }
      }
      const o = py * (taille * 4 + 1) + 1 + px * 4;
      brut[o] = a ? Math.round(r / a) : 0;
      brut[o + 1] = a ? Math.round(g / a) : 0;
      brut[o + 2] = a ? Math.round(b / a) : 0;
      brut[o + 3] = Math.round((a / (SS * SS)) * 255);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(taille, 0);
  ihdr.writeUInt32BE(taille, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloc('IHDR', ihdr),
    bloc('IDAT', zlib.deflateSync(brut, { level: 9 })),
    bloc('IEND', Buffer.alloc(0)),
  ]);
}

const dossier = path.join(__dirname, '..', 'icons');
fs.mkdirSync(dossier, { recursive: true });
fs.writeFileSync(path.join(dossier, 'icon-192.png'), png(192, false));
fs.writeFileSync(path.join(dossier, 'icon-512.png'), png(512, false));
fs.writeFileSync(path.join(dossier, 'icon-maskable-512.png'), png(512, true));
console.log('Icônes générées dans', dossier);
