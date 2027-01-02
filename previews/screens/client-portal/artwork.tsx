'use client';

import { Download } from 'lucide-react';

import { Button } from '@kit/ui/button';

// The preview and the download use the same original, self-contained artwork.
const inks = ['#233f35', '#f6efce', '#ff915e', '#b2c781'];

const sun = `<g fill="currentColor">
${Array.from({ length: 24 }, (_, i) => `<ellipse cy="-33" rx="3.3" ry="19" transform="rotate(${15 * i})"/>`).join('')}
<circle r="21"/></g>`;

const mark = `<g fill="currentColor" text-anchor="middle">
 <text font-family="Georgia,serif" x="-3" font-weight="bold" font-size="92" letter-spacing="-6">Sola</text>
 <text font-size="10" font-weight="bold" letter-spacing="3.5" y="20">COFFEE ROASTERS</text>
</g>`;

function bag(
  x: number,
  y: number,
  angle: number,
  paper: string,
  ink: string,
  origin: string,
  notes: string,
) {
  return `<g transform="translate(${x} ${y}) rotate(${angle})" color="${ink}">
 <ellipse cx="12" cy="362" rx="135" ry="12" fill="#25230f" opacity=".4" filter="url(#shadow)"/>
 <path d="M-107 344L-70 104l164-88 113 301-90 55h-229Z" fill="#12190e" opacity=".19" filter="url(#shadow)"/>
 <path fill="${paper}" d="M-108 0h213l-1 38 10 34 4 266-12 21-204 4-21-9 5-278 10-35z"/>
 <path fill="#150c00" opacity=".2" d="M103 32l11 40 4 266-12 21-5-260Z"/>
 <path fill="#fff" opacity=".22" d="M-107 37l14 47-13 20-6 224-7 26 5-278Z"/>
 <path fill="url(#foil)" d="M-108 0h213l-1 38 10 34 4 266-12 21-204 4-21-9 5-278 10-35z"/>
 <path stroke="#fff" opacity=".26" fill="none" stroke-width="2" d="M-106 5H103M-105 26H103M-104 31H103M-113 86l21-9 6-22m177 4 10 25 12 2M-108 338l16 3 15 13"/>
 <path stroke="#000" opacity=".11" fill="none" d="M-105 8H103M-105 23H103M-105 27H103M-105 32H103M-113 91l22-13 2-13m183 2 7 17 11 5M-113 343l22-3 17 11"/>
 <path d="M-119 354l19-23 10 16 128 6 54-9 26-6-12 21-204 4Z" opacity=".08"/>
 <g transform="translate(-2 132)">${mark}</g>
 <g transform="translate(-3 218) scale(.96)">${sun}</g>
 <g fill="currentColor" text-anchor="middle">
 <text y="298" font-size="17" font-weight="bold" letter-spacing="2">${origin}</text>
 <text y="317" font-size="12">${notes}</text>
 <text y="339" font-size="8" font-weight="bold" letter-spacing="2">WHOLE BEAN · 250 G</text>
 </g></g>`;
}

const packaging = `<defs>
  <linearGradient id="back" x2=".9" y2=".6"><stop stop-color="#e9e5cf"/><stop offset="1" stop-color="#b5b896"/></linearGradient>
  <linearGradient id="foil">
    <stop stop-color="#000" stop-opacity=".18"/><stop offset=".08" stop-color="#fff" stop-opacity=".08"/>
    <stop offset=".2" stop-color="#fff" stop-opacity=".18"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/>
    <stop offset=".84" stop-color="#000" stop-opacity=".04"/><stop offset=".95" stop-color="#000" stop-opacity=".15"/>
    <stop offset="1" stop-color="#000" stop-opacity=".32"/>
  </linearGradient>
  <filter id="shadow" x="-50%" y="-100%" width="200%" height="300%"><feGaussianBlur stdDeviation="9"/></filter>
 </defs>
 <rect width="1000" height="560" fill="url(#back)"/>
 <path d="M0 419L1000 363v197H0Z" fill="#fff" opacity=".19"/>
 <g opacity=".18" filter="url(#shadow)" fill="#505531">
   <path d="M-60 368Q75 200 247-18" stroke="#505531" stroke-width="11"/>
   ${Array.from({ length: 8 }, (_, i) => `<ellipse cx="${i * 35}" cy="${265 - i * 45}" rx="24" ry="112" transform="rotate(${i % 2 ? 74 : -6} ${i * 35} ${265 - i * 45})"/>`).join('')}
   <path d="M760 560l240-207v207z"/>
 </g>
 ${bag(240, 88, 3, '#fa9869', '#592c1c', 'COLOMBIA', 'Peach · Cacao · Almond')}
 ${bag(752, 81, -3, '#254e41', '#f8e7b1', 'GUATEMALA', 'Plum · Honey · Walnut')}
 <g transform="translate(500 94) scale(1.11)">${bag(0, 0, 0, '#fcf0ce', '#274538', 'ETHIOPIA', 'Jasmine · Citrus · Apricot')}</g>`;

const wordmark = `<rect width="1000" height="560" fill="#233f35"/>
 <g color="#f6efce"><g transform="translate(500 150) scale(1.48)">${sun}</g>
 <g transform="translate(500 397) scale(2.65)">${mark}</g></g>`;

const palette = inks
  .map(
    (
      ink,
      i,
    ) => `<g transform="translate(${250 * i} 0)" color="${i ? inks[0] : inks[1]}">
<rect width="250" height="560" fill="${ink}"/><g transform="translate(125 218) scale(1.2)">${sun}</g>
<text x="125" y="400" font-size="28" fill="currentColor" text-anchor="middle">${['Forest', 'Oat', 'Papaya', 'Pistachio'][i]}</text>
<text x="125" y="440" font-size="21" fill="currentColor" text-anchor="middle">${ink.toUpperCase()}</text></g>`,
  )
  .join('');

function artwork(id: string, label: string, source: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 560" width="1000" height="560" font-family="Arial,sans-serif">${source}</svg>`;

  return {
    id,
    label,
    name: 'Sola-' + id + '.svg',
    url: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg),
    bytes: new Blob([svg]).size,
  };
}

export const assets = [
  artwork('packaging-v3', 'Coffee packaging', packaging),
  artwork('wordmark', 'Primary logo', wordmark),
  artwork('palette', 'Colour palette', palette),
] as const;

export type Asset = (typeof assets)[number];

export function Artwork({ file }: { file: Asset }) {
  return (
    <img
      className="block aspect-[1000/560] w-full object-cover"
      src={file.url}
      alt={'Sola Coffee · ' + file.label}
      width={1000}
      height={560}
    />
  );
}

export function DownloadFile({ file }: { file: Asset }) {
  return (
    <Button
      variant="outline"
      size="sm"
      render={<a href={file.url} download={file.name} />}
    >
      <Download /> Download SVG
    </Button>
  );
}
