import type { CityConfig } from '../types/radar';

declare const __CITY_CONFIG__: CityConfig;

export const cityConfig: CityConfig = __CITY_CONFIG__;

export function placeLabelSingular(): string {
  return cityConfig.placesLabel || 'bairro';
}

export function placeLabelPlural(): string {
  const s = placeLabelSingular().toLowerCase();
  if (s === 'agrovila') return 'agrovilas';
  if (s === 'localidade') return 'localidades';
  return `${s}s`;
}

export function placeArticle(): string {
  const s = placeLabelSingular().toLowerCase();
  if (s === 'agrovila' || s === 'localidade') return 'sua';
  return 'seu';
}
