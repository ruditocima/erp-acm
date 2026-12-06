export function formatCurrency(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(num);
}

export function formatNumber(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('id-ID').format(num);
}

export function generateId(prefix = 'ID') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
}

export function terbilang(nilai) {
  const angka = Math.floor(Math.abs(Number(nilai) || 0));
  if (angka === 0) return 'Nol Rupiah';

  const satuan = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];

  function sebut(n) {
    if (n < 12) return satuan[n];
    if (n < 20) return `${sebut(n - 10)} Belas`;
    if (n < 100) return `${sebut(Math.floor(n / 10))} Puluh ${sebut(n % 10)}`.trim();
    if (n < 200) return `Seratus ${sebut(n - 100)}`.trim();
    if (n < 1000) return `${sebut(Math.floor(n / 100))} Ratus ${sebut(n % 100)}`.trim();
    if (n < 2000) return `Seribu ${sebut(n - 1000)}`.trim();
    if (n < 1000000) return `${sebut(Math.floor(n / 1000))} Ribu ${sebut(n % 1000)}`.trim();
    if (n < 1000000000) return `${sebut(Math.floor(n / 1000000))} Juta ${sebut(n % 1000000)}`.trim();
    if (n < 1000000000000) return `${sebut(Math.floor(n / 1000000000))} Miliar ${sebut(n % 1000000000)}`.trim();
    return `${sebut(Math.floor(n / 1000000000000))} Triliun ${sebut(n % 1000000000000)}`.trim();
  }

  const hasil = sebut(angka).replace(/\s+/g, ' ').trim();
  return `${nilai < 0 ? 'Minus ' : ''}${hasil} Rupiah`;
}

export function exportToCsv(filename, headers, rows) {
  const escapeCell = (val) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvLines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(','))
  ];

  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
