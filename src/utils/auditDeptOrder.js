export const NC_DEPT_SHORTCUTS = [
  { label: 'KPM', q: 'KPM' },
  { label: 'RPS', q: 'RPS' },
  { label: 'RGU', q: 'RGU' },
  { label: 'RTC', q: 'RTC' },
  { label: 'Pharmacy', q: 'Pharmacy' },
  { label: 'Physio', q: 'Physio' },
  { label: 'TIPS', q: 'TIPS' },
  { label: 'ZIA', q: 'ZIA' },
  { label: 'HR', q: 'HR' },
  { label: 'Stores', q: 'Stores' },
  { label: 'IT & CCTV', q: 'IT' }
];

export const getNcDeptRank = (dept) => {
  const d = String(dept || '').trim().toLowerCase().replace(/\s+/g, '');
  if (!d) return 999;
  if (d === 'kpm') return 1;
  if (d === 'rps') return 2;
  if (d === 'rgu' || d.startsWith('rgu(') || d.startsWith('rcas')) return 3;
  if (d === 'rtc' || d.startsWith('rtc(')) return 4;
  if (d.includes('pharmacy')) return 5;
  if (d.includes('physio')) return 6;
  if (d === 'tips') return 7;
  if (d === 'zia') return 8;
  if (d === 'hr') return 9;
  if (d.includes('store') || d.includes('sotre')) return 10;
  if (d.includes('it') && d.includes('cctv')) return 11;
  return 999;
};
