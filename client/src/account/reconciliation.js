// Read-only comparison against the existing NSE-only workspace contract.
// A symbol/exchange match is not proof of ISIN or account-wide equivalence.
const symbolPattern = /^[A-Z0-9&-]{1,20}$/;
function decimalKey(value, allowZero = false) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const text = String(value);
  if (!/^(?:0|[1-9]\d{0,8})(?:\.\d{1,4})?$/.test(text) || Number(text) > 100000000 || (!allowZero && Number(text) === 0)) return null;
  const [whole, fraction = ''] = text.split('.');
  return whole + '.' + fraction.padEnd(4, '0');
}
export function reconcileHoldings(broker, workspace, synthetic = false) {
  const rows = broker.map(row => ({
    symbol: row?.symbol, exchange: synthetic ? 'NSE' : row?.exchange,
    quantity: row?.quantity, t1Quantity: synthetic ? '0' : row?.t1Quantity,
    averagePrice: synthetic ? row?.avgPrice : row?.averagePrice,
    isin: row?.isin, instrumentToken: row?.instrumentToken, product: row?.product,
    usedQuantity: row?.usedQuantity, collateralQuantity: row?.collateralQuantity,
    realisedQuantity: row?.realisedQuantity, mtfQuantity: row?.mtfQuantity, discrepancy: row?.discrepancy,
  }));
  const counts = new Map();
  for (const row of rows) {
    const key = row.exchange + ':' + row.symbol;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const seen = new Set();
  const compared = rows.map(row => {
    const validSymbol = typeof row.symbol === 'string' && symbolPattern.test(row.symbol);
    const existing = row.exchange === 'NSE' && validSymbol ? workspace.find(item => item.symbol === row.symbol) : undefined;
    if (existing) seen.add(existing.symbol);
    const quantity = decimalKey(row.quantity, true), t1 = decimalKey(row.t1Quantity, true), cost = decimalKey(row.averagePrice);
    let status;
    if (!validSymbol || row.exchange !== 'NSE') status = 'unsupported';
    else if (counts.get(row.exchange + ':' + row.symbol) !== 1) status = 'duplicate';
    else if (quantity === null || t1 === null || cost === null || quantity === '0.0000') status = 'incomplete';
    else if (t1 !== '0.0000') status = 'pending';
    else if (existing && (row.discrepancy===true ||
      [row.usedQuantity,row.collateralQuantity,row.mtfQuantity].some(value=>value!=null&&value!==0))) status='restricted';
    else if (!existing) status = 'broker_only';
    else if (quantity === decimalKey(existing.quantity) && cost === decimalKey(existing.avgPrice)) status = 'matching';
    else status = 'different';
    const sameIsin = typeof row.isin === 'string' && rows.some(other=>other!==row && other.isin===row.isin);
    let importReview = 'not_new';
    if (synthetic) importReview = 'synthetic';
    else if (status === 'broker_only') {
      if (!/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(row.isin || '') || !Number.isSafeInteger(row.instrumentToken) || row.instrumentToken <= 0 || sameIsin) importReview = 'identity';
      else if (row.product !== 'CNC' || row.usedQuantity !== 0 || row.collateralQuantity !== 0 || row.mtfQuantity !== 0 || row.discrepancy !== false ||
        !Number.isSafeInteger(row.realisedQuantity) || decimalKey(row.realisedQuantity) !== quantity || !Number.isSafeInteger(row.quantity)) importReview = 'position';
      else importReview = 'schema_gate';
    } else if (!existing) importReview = 'review';
    return { ...row, existing, status, importReview };
  });
  return [...compared, ...workspace.filter(row => !seen.has(row.symbol)).map(existing => ({ symbol: existing.symbol, exchange: 'NSE', existing, status: 'workspace_only', importReview: 'not_new' }))];
}
