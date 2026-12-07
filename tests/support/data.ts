export const CREDENTIALS = {
  email: 'qa@doutor-ie.com',
  password: 'Teste123',
};

/** Data local no formato YYYY-MM-DD, com deslocamento em dias. */
export function isoDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const randomSession = (prefix = 'qa') =>
  `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

/** Payload de revisão concluída VÁLIDA. Cada teste altera apenas um campo. */
export const validRevision = (overrides: Record<string, unknown> = {}) => ({
  status: 'completed',
  mileage: 50000,
  date: '2024-05-10',
  type: 'preventiva',
  oilChanged: false,
  oilType: '',
  oilQuantity: null,
  notes: '',
  ...overrides,
});
