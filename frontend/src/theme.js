// Shared emerald-green brand tokens for charts, formatting, and visual polish.
export const brand = {
  emerald: '#047857',
  emeraldDeep: '#064E3B',
  forest: '#123C32',
  emeraldSoft: '#DCEFE5',
  ivory: '#F7F8F3',
  surface: '#FFFFFF',
  muted: '#52665E',
  hairline: '#D8E5DE',
  amberAccent: '#B45309',
}

export const chartFont = {
  family: 'Manrope, sans-serif',
  size: 11,
}

export const baseChartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  interaction: { intersect: false, mode: 'index' },
  plugins: {
    legend: {
      labels: { color: brand.forest, font: chartFont, boxWidth: 12, padding: 18 },
    },
    tooltip: {
      backgroundColor: brand.forest,
      titleFont: chartFont,
      bodyFont: chartFont,
      padding: 12,
      cornerRadius: 6,
      displayColors: true,
    },
  },
  scales: {
    x: {
      grid: { color: brand.hairline, drawBorder: false },
      ticks: { color: brand.muted, font: chartFont },
    },
    y: {
      grid: { color: brand.hairline, drawBorder: false },
      ticks: { color: brand.muted, font: chartFont },
    },
  },
}

// Indian Rupee (INR) formatting for all finalized resale prices.
export const inr = (value) =>
  `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(
    Math.round(Number(value) || 0),
  )}`

// Neutral formatting for the preserved 2-feature illustrative dataset.
export const money = (value) =>
  new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(
    Number(value) || 0,
  )

export const number = (value, digits = 2) =>
  Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
