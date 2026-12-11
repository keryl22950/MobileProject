function portrait({ id, description, colors, face, backHair, frontHair, details = '' }) {
  const { background, ridge, coat, skin, shade, hair } = colors;
  return {
    id,
    description,
    svg: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
      <circle cx="32" cy="32" r="32" fill="${background}"/>
      <path d="M1 43 18 23l8 9 10-13 18 25" fill="none" stroke="${ridge}" stroke-opacity=".44" stroke-width="2"/>
      ${backHair ? `<path d="${backHair}" fill="${hair}"/>` : ''}
      <path d="M10 58c2-9 10-15 22-15s20 6 22 15a32 32 0 0 1-44 0Z" fill="${coat}"/>
      <path d="M26 39h12v8c-3 4-9 4-12 0Z" fill="${shade}"/>
      <path d="${face}" fill="${skin}"/>
      <path d="${frontHair}" fill="${hair}"/>
      <path d="M26 31h1m10 0h1m-9 7c2 2 4 2 6 0" fill="none" stroke="#382936" stroke-linecap="round" stroke-width="1.6"/>
      ${details}
      <path d="m23 49 9 5 9-5" fill="none" stroke="#F0F7FF" stroke-opacity=".68" stroke-linecap="round" stroke-width="1.8"/>
    </svg>`,
  };
}

const roundFace = 'M20 24c0-7 5-12 12-12s12 5 12 12v8c0 8-5 13-12 13s-12-5-12-13Z';
const longFace = 'M21 23c0-8 4-12 11-12s11 5 11 12v8c0 8-4 15-11 15s-11-7-11-15Z';

export const avatarPresets = [
  {
    id: 'man',
    description: 'cheveux bruns courts, veste bleue',
    svg: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
      <circle cx="32" cy="32" r="32" fill="#263C63"/>
      <path d="M1 43 18 23l8 9 10-13 18 25" fill="none" stroke="#6888BC" stroke-opacity=".44" stroke-width="2"/>
      <path d="M10 58c2-9 10-15 22-15s20 6 22 15a32 32 0 0 1-44 0Z" fill="#6F9DF2"/>
      <path d="M26 39h12v8c-3 4-9 4-12 0Z" fill="#CA8C70"/>
      <path d="M20 24c0-7 5-12 12-12s12 5 12 12v8c0 8-5 13-12 13s-12-5-12-13Z" fill="#E5AC8B"/>
      <path d="M19 30v-6c0-9 5-14 14-14 7 0 12 5 12 12v6l-4-7c-5 2-10 2-16 0l-2 8Z" fill="#202539"/>
      <path d="M26 31h1m10 0h1m-9 7c2 2 4 2 6 0" fill="none" stroke="#46313A" stroke-linecap="round" stroke-width="1.6"/>
      <path d="m22 48 10 5 10-5" fill="none" stroke="#D3E5FF" stroke-linecap="round" stroke-width="2"/>
    </svg>`,
  },
  {
    id: 'woman',
    description: 'cheveux bruns longs, veste violette',
    svg: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
      <circle cx="32" cy="32" r="32" fill="#3E3157"/>
      <path d="M2 44 17 25l9 10 10-14 19 23" fill="none" stroke="#9D84C7" stroke-opacity=".48" stroke-width="2"/>
      <path d="M16 45c3-4 2-17 3-23 1-8 6-13 13-13 9 0 14 6 14 15 0 7 0 16 3 21-4 2-10 3-17 3s-13-1-16-3Z" fill="#282137"/>
      <path d="M10 58c2-9 10-15 22-15s20 6 22 15a32 32 0 0 1-44 0Z" fill="#AA8DDE"/>
      <path d="M26 39h12v8c-3 4-9 4-12 0Z" fill="#A66655"/>
      <path d="M21 25c0-7 5-12 11-12s11 5 11 12v7c0 8-5 13-11 13s-11-5-11-13Z" fill="#C88870"/>
      <path d="M19 28c0-11 5-16 13-17 8-1 13 5 13 16-6-2-9-6-10-10-3 5-8 8-16 11Z" fill="#2A2338"/>
      <path d="M26 31h1m10 0h1m-9 7c2 2 4 2 6 0" fill="none" stroke="#402B3A" stroke-linecap="round" stroke-width="1.6"/>
      <path d="m23 47 9 6 9-6" fill="none" stroke="#EFDCFF" stroke-linecap="round" stroke-width="2"/>
    </svg>`,
  },
  portrait({
    id: 'dark-curls',
    description: 'cheveux noirs bouclés, veste verte',
    colors: {
      background: '#234B4D',
      ridge: '#83C4B6',
      coat: '#63BAA8',
      skin: '#9E6049',
      shade: '#754434',
      hair: '#241E2A',
    },
    face: roundFace,
    backHair: 'M16 31c-5-2-4-10 0-12-1-5 3-9 8-9 2-4 9-5 13-2 5-1 10 2 11 7 5 2 6 8 3 12l-6 7H19Z',
    frontHair: 'M17 25c-1-7 6-14 15-14 9 0 15 6 15 14l-3 4-2-8c-2 5-8 5-11 1-1 4-7 5-10 2l-1 5Z',
    details: '<path d="M21 34h1m20 0h1" fill="none" stroke="#E8BB76" stroke-linecap="round" stroke-width="1.5"/>',
  }),
  portrait({
    id: 'blond-crop',
    description: 'cheveux blonds en mèche, veste indigo',
    colors: {
      background: '#384370',
      ridge: '#A8B9EB',
      coat: '#7A91DC',
      skin: '#F1BF9F',
      shade: '#D1967D',
      hair: '#D9A95A',
    },
    face: roundFace,
    frontHair: 'M18 29v-7c0-5 3-10 9-12 4-2 10-2 15 0l-2 3c5 1 7 5 7 11v5l-4-5c0-4-3-7-6-7-4 4-8 6-14 6l-2 7Z',
    details: '<path d="M24 17c5-3 9-4 13-4" fill="none" stroke="#F9DC92" stroke-linecap="round" stroke-width="1.8"/>',
  }),
  portrait({
    id: 'copper-freckles',
    description: 'cheveux roux et taches de rousseur, veste ocre',
    colors: {
      background: '#59414D',
      ridge: '#DD9C85',
      coat: '#C59257',
      skin: '#EFBA9C',
      shade: '#CC8872',
      hair: '#A54F36',
    },
    face: longFace,
    backHair: 'M16 41c3-4 1-15 3-21 2-7 7-11 14-11 9 0 14 6 14 16v16c-4 3-10 4-15 4-6 0-12-1-16-4Z',
    frontHair: 'M18 31c-1-10 4-20 14-20 8 0 15 5 15 16-6-1-11-5-13-9-3 5-8 8-12 9l-1 11Z',
    details:
      '<path d="M24 35h.1m3 1h.1m9 0h.1m3-1h.1" fill="none" stroke="#B36F62" stroke-linecap="round" stroke-width="1.6"/>',
  }),
  portrait({
    id: 'gray-temples',
    description: 'tempes grises et lunettes, veste marine',
    colors: {
      background: '#293C59',
      ridge: '#8AACCD',
      coat: '#527EA8',
      skin: '#B97B58',
      shade: '#92583F',
      hair: '#33303D',
    },
    face: longFace,
    frontHair: 'M19 30v-6c0-8 5-13 13-13 9 0 13 5 13 14v5h-3l-2-10c-4 2-9 2-14 0l-4 10Z',
    details:
      '<path d="m20 24 2 5m22-5-2 5" stroke="#B1ADB8" stroke-linecap="round" stroke-width="2.5"/><path d="M22 30h8v3c-1 3-7 3-8 0Zm12 0h8v3c-1 3-7 3-8 0Zm-4 1h4" fill="none" stroke="#352B3C" stroke-linejoin="round" stroke-width="1.2"/>',
  }),
  portrait({
    id: 'silver-bun',
    description: 'cheveux argentés en chignon, veste prune',
    colors: {
      background: '#473A61',
      ridge: '#A99ACA',
      coat: '#A27FB4',
      skin: '#D9A386',
      shade: '#B97966',
      hair: '#D5CFDC',
    },
    face: longFace,
    backHair: 'M26 16a8 8 0 1 1 15-2c5 3 7 8 6 15l-4 9H20l-3-9c-1-7 3-12 9-13Z',
    frontHair: 'M19 30c-2-10 4-17 13-17s15 6 14 17l-3-3c-5-2-9-5-11-9-2 5-7 8-11 9Z',
    details:
      '<path d="M24 34h3m10 0h3m-12 6-2 1m12-1 1 1" fill="none" stroke="#A5675A" stroke-linecap="round" stroke-width="1"/>',
  }),
  portrait({
    id: 'white-beard',
    description: 'cheveux et barbe blancs, veste bordeaux',
    colors: {
      background: '#55404B',
      ridge: '#C99DAB',
      coat: '#BA7384',
      skin: '#E1B092',
      shade: '#BB816C',
      hair: '#EEE8E5',
    },
    face: longFace,
    frontHair: 'M19 29c-1-7 2-12 6-14 2-2 5-3 7-3-4 3-6 5-7 8l-3 10Zm19-15c5 2 8 9 7 15l-3 1-2-8Z',
    details:
      '<path d="M22 35c1 4 4 6 7 6h6c3 0 6-2 7-6 1 7-3 12-10 12s-11-5-10-12Z" fill="#EEE8E5"/><path d="M24 34h2m12 0h2m-11 9c2 1 4 1 6 0" fill="none" stroke="#AF7B72" stroke-linecap="round" stroke-width="1"/>',
  }),
];

export function getAvatarPreset(id) {
  return avatarPresets.find((preset) => preset.id === id);
}
