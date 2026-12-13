const round2 = (n) => Math.round(n * 100) / 100;

export function groupKeyFor(dateIso, grouping) {
  if (grouping === 'day') return dateIso;
  if (grouping === 'month') return dateIso.slice(0, 7);
  return dateIso.slice(0, 4);
}

export function totals(rows) {
  let income = 0;
  let expense = 0;
  for (const r of rows) {
    if (r.type === 'income') income += r.amount;
    else expense += r.amount;
  }
  // Balance is taken from the rounded figures so it always equals income - expense as shown.
  income = round2(income);
  expense = round2(expense);
  return { income, expense, balance: round2(income - expense), count: rows.length };
}

export function groupTransactions(rows, grouping) {
  const map = new Map();
  for (const r of rows) {
    const key = groupKeyFor(r.date, grouping);
    if (!map.has(key)) {
      map.set(key, { key, items: [] });
    }
    map.get(key).items.push(r);
  }
  return [...map.values()].map((g) => {
    const { income, expense, balance } = totals(g.items);
    return {
      key: g.key,
      items: g.items,
      subtotals: { income, expense, net: balance },
    };
  });
}
