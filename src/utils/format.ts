import type { ProposalCategory } from '../types/radar';

export const CATEGORY_META: Record<
  ProposalCategory,
  { label: string; short: string; pillClass: string }
> = {
  pedido: { label: 'Pedido no local', short: 'Pedido', pillClass: 'tag--in' },
  cobranca: { label: 'Cobrança', short: 'Cobrança', pillClass: 'tag--on' },
  homenagem: { label: 'Homenagem', short: 'Homenagem', pillClass: 'tag--out' },
  lei: { label: 'Lei / Projeto', short: 'Lei', pillClass: '' },
  outros: { label: 'Outros', short: 'Outros', pillClass: 'tag--out' },
};

export function normalizeSearch(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function formatDateTimePt(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatDateShort(
  dateStr: string,
  fallbackYear?: number,
  dataExata?: boolean
): string {
  if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr) && dataExata !== false) {
    const [y, m, d] = dateStr.split('-');
    return `${d}/${m}/${y}`;
  }
  return fallbackYear ? `Ano ${fallbackYear} (data no PDF)` : 'Data não informada';
}

export function getInitials(name: string): string {
  const parts = name
    .replace(/\b(da|de|do|das|dos|prof\.?)\b/gi, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'VR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
