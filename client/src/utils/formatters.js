import { format, isValid, parseISO } from 'date-fns';
import { COLORS_MAP } from './constants';

/**
 * Formats an amount using Indian numbering system with ₹ prefix.
 * Pass compact=true (or use formatCompactCurrency) for Lakhs/Crores formatting.
 */
export function formatCurrency(amount, currency = 'INR', compact = false) {
  const num = Number(amount);
  if (amount === null || amount === undefined || Number.isNaN(num)) {
    return currency === 'INR' ? '₹0' : '0';
  }

  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  const symbol = currency === 'INR' ? '₹' : `${currency} `;

  if (compact) {
    if (abs >= 1e7) {
      return `${sign}${symbol}${(abs / 1e7).toFixed(2)} Cr`;
    }
    if (abs >= 1e5) {
      return `${sign}${symbol}${(abs / 1e5).toFixed(2)} L`;
    }
  }

  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(num);
  } catch {
    return `${sign}${symbol}${Math.round(abs).toLocaleString('en-IN')}`;
  }
}

export function formatCompactCurrency(amount, currency = 'INR') {
  return formatCurrency(amount, currency, true);
}

/**
 * Formats percentage values consistently.
 * If isFraction is true, multiplies by 100 before formatting.
 */
export function formatPercent(val, decimals = 1, isFraction = false) {
  if (val === null || val === undefined || val === '') return '0%';
  const num = Number(val);
  if (Number.isNaN(num)) return '0%';
  const pct = isFraction ? num * 100 : num;
  return `${pct.toFixed(decimals)}%`;
}

/**
 * Formats ISO/Date objects cleanly.
 */
export function formatDate(date, includeTime = false) {
  if (!date) return '—';
  try {
    const parsed = typeof date === 'string' ? parseISO(date) : new Date(date);
    if (!isValid(parsed)) {
      const fallback = new Date(date);
      if (!isValid(fallback)) return '—';
      return format(fallback, includeTime ? 'dd MMM yyyy, hh:mm a' : 'dd MMM yyyy');
    }
    return format(parsed, includeTime ? 'dd MMM yyyy, hh:mm a' : 'dd MMM yyyy');
  } catch {
    return '—';
  }
}

/**
 * Normalizes a risk band label to High | Medium | Low.
 */
export function formatRiskBand(band) {
  if (!band) return 'Low';
  const normalized = String(band).trim().toLowerCase();
  if (normalized === 'high' || normalized === 'critical') return 'High';
  if (normalized === 'medium' || normalized === 'moderate') return 'Medium';
  if (normalized === 'low') return 'Low';
  return band.charAt(0).toUpperCase() + band.slice(1).toLowerCase();
}

export function getRiskColor(band) {
  const formatted = formatRiskBand(band);
  return COLORS_MAP.risk[formatted]?.text || 'text-slate-600';
}

export function getRiskBgColor(band) {
  const formatted = formatRiskBand(band);
  const config = COLORS_MAP.risk[formatted];
  if (!config) return 'bg-slate-50 border-slate-200 text-slate-700';
  return `${config.bg} ${config.border} ${config.text}`;
}

export function truncate(str, n = 48) {
  if (!str) return '';
  const text = String(str);
  if (text.length <= n) return text;
  return `${text.slice(0, Math.max(0, n - 1))}…`;
}

export function formatNumber(n) {
  const num = Number(n);
  if (n === null || n === undefined || Number.isNaN(num)) return '0';
  return new Intl.NumberFormat('en-IN').format(num);
}

/**
 * Converts a probability value that may be 0..1 or 0..100 into a 0..100 number.
 */
export function normalizeScorePercent(val) {
  const num = Number(val);
  if (Number.isNaN(num)) return 0;
  if (num > 0 && num <= 1) return Number((num * 100).toFixed(1));
  return Number(num.toFixed(1));
}
