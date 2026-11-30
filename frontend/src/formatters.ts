const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

export function formatMoney(amount: number): string {
  return currencyFormatter.format(amount);
}

export function formatShapeName(shape: string | undefined): string {
  if (!shape) return 'Rectangle';
  if (/^l/i.test(shape)) return 'L-Shape';
  if (/^u/i.test(shape)) return 'U-Shape';
  return 'Rectangle';
}
