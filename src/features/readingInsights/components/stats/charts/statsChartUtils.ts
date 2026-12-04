export const CHART_COLORS = [
  '#FF7E5F',
  '#42D1D1',
  '#FFBC42',
  '#9C4DD4',
  '#45B69C',
  '#F06292',
  '#64B5F6',
  '#FFD54F',
];

export function timeFrameToFrom(timeFrame: string): string | undefined {
  const now = new Date();
  if (timeFrame === 'last-week') {
    const d = new Date(now);
    d.setDate(d.getDate() - 7);
    return d.toISOString().split('T')[0];
  }
  if (timeFrame === 'last-month') {
    const d = new Date(now);
    d.setMonth(d.getMonth() - 1);
    return d.toISOString().split('T')[0];
  }
  return undefined;
}
