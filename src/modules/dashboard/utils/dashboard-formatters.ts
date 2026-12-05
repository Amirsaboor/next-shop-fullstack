export function formatDashboardNumber(value: number) {
  return new Intl.NumberFormat('fa-IR').format(value);
}

export function formatDashboardPrice(value: number) {
  return `${formatDashboardNumber(value)} تومان`;
}

export function formatDashboardDate(value: string) {
  return new Intl.DateTimeFormat('fa-IR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(value));
}
