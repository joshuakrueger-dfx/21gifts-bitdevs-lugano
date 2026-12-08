import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const qrcode = require('../vendor/qrcode-generator/qrcode.js');

const CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
const GENERATORS = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];

function polymod(values) {
  let checksum = 1;
  for (const value of values) {
    const top = checksum >>> 25;
    checksum = ((checksum & 0x1ffffff) << 5) ^ value;
    for (let bit = 0; bit < 5; bit += 1) {
      if ((top >>> bit) & 1) checksum ^= GENERATORS[bit];
    }
  }
  return checksum;
}

function expandHrp(hrp) {
  return [
    ...Array.from(hrp, (character) => character.charCodeAt(0) >>> 5),
    0,
    ...Array.from(hrp, (character) => character.charCodeAt(0) & 31),
  ];
}

function convertBits(bytes, fromBits, toBits, pad) {
  let accumulator = 0;
  let bitCount = 0;
  const result = [];
  const mask = (1 << toBits) - 1;
  for (const value of bytes) {
    accumulator = (accumulator << fromBits) | value;
    bitCount += fromBits;
    while (bitCount >= toBits) {
      bitCount -= toBits;
      result.push((accumulator >>> bitCount) & mask);
    }
  }
  if (pad && bitCount > 0) result.push((accumulator << (toBits - bitCount)) & mask);
  return result;
}

function encodeBech32(hrp, data) {
  const values = [...expandHrp(hrp), ...data, 0, 0, 0, 0, 0, 0];
  const checksum = polymod(values) ^ 1;
  const checksumWords = Array.from({ length: 6 }, (_, index) => (checksum >>> (5 * (5 - index))) & 31);
  return `${hrp}1${[...data, ...checksumWords].map((value) => CHARSET[value]).join('')}`;
}

const lnurlUrl = 'https://21.gifts/.well-known/lnurlp/joshua';
const words = convertBits(new TextEncoder().encode(lnurlUrl), 8, 5, true);
const lnurl = encodeBech32('lnurl', words).toUpperCase();
const qr = qrcode(0, 'M');
qr.addData(`lightning:${lnurl}`);
qr.make();

const svg = `${qr.createSvgTag({
  cellSize: 8,
  margin: 32,
  scalable: true,
  title: 'Lightning payment QR code',
  alt: 'LNURL QR code for joshua@21.gifts',
})}\n`;

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
writeFileSync(resolve(scriptDirectory, '../pay/static-qr.svg'), svg, 'utf8');
process.stdout.write(`${lnurl}\n`);
