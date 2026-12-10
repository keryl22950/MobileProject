export const avatarPresets = [
  {
    id: 'man',
    label: 'Homme',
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
    label: 'Femme',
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
];

export function getAvatarPreset(id) {
  return avatarPresets.find((preset) => preset.id === id);
}
