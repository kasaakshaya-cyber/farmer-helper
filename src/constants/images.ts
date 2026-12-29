export const IMAGES = {
  hero: '/src/assets/images/hero_farmland_sunrise_1798525289412.jpg',
  chilli: '/src/assets/images/crop_chilli_field_1798525290428.jpg',
  cotton: '/src/assets/images/crop_cotton_field_1798525290805.jpg',
  paddy: '/src/assets/images/crop_paddy_field_1798525291131.jpg',
  maize: '/src/assets/images/crop_maize_field_1798525290910.jpg',
  tomato: '/src/assets/images/crop_tomato_field_1798525291802.jpg',
} as const;

export function getCropImage(cropIdOrName: string): string | null {
  const key = cropIdOrName.toLowerCase().trim();
  if (key.includes('chilli') || key.includes('మిర్చి')) return IMAGES.chilli;
  if (key.includes('cotton') || key.includes('పత్తి')) return IMAGES.cotton;
  if (key.includes('paddy') || key.includes('వరి')) return IMAGES.paddy;
  if (key.includes('maize') || key.includes('మొక్కజొన్న')) return IMAGES.maize;
  if (key.includes('tomato') || key.includes('టమాట')) return IMAGES.tomato;
  return null;
}
