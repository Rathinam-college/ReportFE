export const getTransportBudgetCanonicalRank = (branch, paramName, isTotal = false) => {
  const b = String(branch || '').trim().toLowerCase();
  const p = String(paramName || '').trim().toLowerCase();
  if (isTotal || p === 'total expenses') return b === 'university' ? 9 : 7;
  if (p.includes('emi')) return b === 'university' ? 10 : 8;
  if (p.includes('fuel')) return 1;
  if (p.startsWith('fc') || p.includes(' fc ')) return 2;
  if (p.includes('statutory')) return 3;
  if (p.includes('repair') || p.includes('maintenance')) return 4;
  if (b === 'university') {
    if (p.includes('cctv')) return 5;
    if (p.includes('parking') || p.includes('fastag')) return 6;
    if (p.includes('employee') || p.includes('driver')) return 7;
    if (p.includes('other')) return 8;
  } else {
    if (p.includes('other')) return 5;
    if (p.includes('employee') || p.includes('driver')) return 6;
  }
  return 50;
};

export const sortTransportBudgetItems = (branch, items = []) => {
  if (!Array.isArray(items)) return [];
  return [...items].sort((a, b) => {
    const rA = getTransportBudgetCanonicalRank(branch, a?.param || a?.param_name, !!a?.isTotal);
    const rB = getTransportBudgetCanonicalRank(branch, b?.param || b?.param_name, !!b?.isTotal);
    if (rA !== rB) return rA - rB;
    const oA = Number(a?.order ?? a?.display_order ?? 999);
    const oB = Number(b?.order ?? b?.display_order ?? 999);
    if (oA !== oB) return oA - oB;
    return Number(a?.id ?? 0) - Number(b?.id ?? 0);
  });
};
