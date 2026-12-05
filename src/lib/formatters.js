const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(value) {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return '₹0.00';
  return inrFormatter.format(num);
}

export function formatDateTimeIST(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDateIST(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function computeDiscountMetrics(mrpInput, sellingInput) {
  const mrp = Math.max(0, Number(mrpInput || 0));
  const selling = Math.max(0, Number(sellingInput || 0));
  if (mrp <= 0 || selling >= mrp) {
    return { discountAmount: 0, discountPercentage: 0 };
  }
  const discountAmount = Number((mrp - selling).toFixed(2));
  const discountPercentage = Number(((discountAmount / mrp) * 100).toFixed(2));
  return { discountAmount, discountPercentage };
}
