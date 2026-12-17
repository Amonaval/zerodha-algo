import {units,rupees,brokerPrice,brokerCost} from './portfolioCostMath';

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
function validIdentity(row) {
  return /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(row.isin||'') &&
    Number.isSafeInteger(row.instrumentToken) && row.instrumentToken>0;
}
function positionReview(row,duplicate,sameIsin) {
  if(sameIsin)return 'Same ISIN on multiple rows. Check for overlapping shares.';
  if(duplicate)return 'Repeated instrument. Check for double counting.';
  if(!['NSE','BSE'].includes(row.exchange)||!symbolPattern.test(row.symbol||''))return 'Instrument mapping unavailable.';

  if(row.usedQuantity>0)return 'Shares already used or sold.';
  if(row.collateralQuantity>0)return 'Shares pledged as collateral.';
  if(row.mtfQuantity>0)return 'Margin-funded shares.';
  if(row.discrepancy===true)return 'Broker reported a discrepancy.';
  if(row.t1Quantity>0&&row.realisedQuantity!==row.quantity)return 'Settlement needs review. The settled quantity is missing or inconsistent.';
  if(!validIdentity(row))
    return 'Missing or invalid ISIN or instrument identifier.';
  if(row.t1Quantity>0)return 'Settlement pending. T1 is shown separately.';
  if(row.product!=='CNC'||row.t1Quantity!==0||row.usedQuantity!==0||row.collateralQuantity!==0||
    row.mtfQuantity!==0||row.discrepancy!==false||!Number.isSafeInteger(row.quantity)||
    row.realisedQuantity!==row.quantity||!decimalKey(row.quantity))return 'Check delivery quantity, settlement and restrictions.';
  return null;
}
// A T1 balance is a purchase awaiting delivery, not a missing investment.
// Kite quantity and t1_quantity are separate. Never include sold, pledged,
// financed, discrepant or duplicate rows in this projection.
function pendingDelivery(row,duplicate,sameIsin){
  return !duplicate&&!sameIsin&&validIdentity(row)&&['NSE','BSE'].includes(row.exchange)&&
    symbolPattern.test(row.symbol||'')&&row.product==='CNC'&&row.usedQuantity===0&&
    row.collateralQuantity===0&&row.mtfQuantity===0&&row.discrepancy===false&&
    Number.isSafeInteger(row.quantity)&&row.quantity>=0&&row.realisedQuantity===row.quantity&&Number.isSafeInteger(row.t1Quantity)&&
    row.t1Quantity>0&&Number.isSafeInteger(row.quantity+row.t1Quantity)&&
    !!decimalKey(row.quantity+row.t1Quantity)&&!!brokerPrice(row.averagePrice);
}
function amount(quantity,price){
  const cost=brokerCost(units(String(quantity)),price);
  return cost===null?null:rupees(cost);
}

export function reconcileHoldings(broker, workspace, synthetic = false) {
  const rows = broker.map(row => ({
    symbol: row?.symbol, exchange: synthetic ? 'NSE' : row?.exchange,
    lastPrice: row?.lastPrice, quantity: row?.quantity, t1Quantity: synthetic ? '0' : row?.t1Quantity,
    averagePrice: synthetic ? row?.avgPrice : row?.averagePrice,
    isin: row?.isin, instrumentToken: row?.instrumentToken, product: row?.product,
    usedQuantity: row?.usedQuantity, collateralQuantity: row?.collateralQuantity,
    realisedQuantity: row?.realisedQuantity, mtfQuantity: row?.mtfQuantity, discrepancy: row?.discrepancy,
  }));
  const counts = new Map(),isins=new Map(),tokens=new Map();
  for (const row of rows) {
    const key = row.exchange + ':' + row.symbol;
    counts.set(key, (counts.get(key) || 0) + 1);
    if(typeof row.isin==='string')isins.set(row.isin,(isins.get(row.isin)||0)+1);
    if(Number.isSafeInteger(row.instrumentToken)&&row.instrumentToken>0)
      tokens.set(row.instrumentToken,(tokens.get(row.instrumentToken)||0)+1);
  }
  const seen = new Set();
  const compared = rows.map(row => {
    const validSymbol = typeof row.symbol === 'string' && symbolPattern.test(row.symbol);
    const existing = row.exchange === 'NSE' && validSymbol ? workspace.find(item => (item.exchange??'NSE')==='NSE' && item.symbol === row.symbol) : undefined;
    if (existing) seen.add(existing);
    const quantity = decimalKey(row.quantity, true), t1 = decimalKey(row.t1Quantity, true), cost = brokerPrice(row.averagePrice)?.canonical??null;
    const duplicate=counts.get(row.exchange + ':' + row.symbol)!==1||(tokens.get(row.instrumentToken)||0)>1;
    let status;
    if (!validSymbol || row.exchange !== 'NSE') status = 'unsupported';
    else if (duplicate) status = 'duplicate';
    else if (quantity === null || t1 === null || cost === null || quantity === '0.0000') status = 'incomplete';
    else if (t1 !== '0.0000') status = 'pending';
    else if (existing && (row.discrepancy===true ||
      [row.usedQuantity,row.collateralQuantity,row.mtfQuantity].some(value=>value!=null&&value!==0))) status='restricted';
    else if (!existing) status = 'broker_only';
    else if (quantity === decimalKey(existing.quantity) && cost === brokerPrice(existing.avgPrice)?.canonical) status = 'matching';
    else status = 'different';
    const sameIsin = (isins.get(row.isin)||0)>1;
    const reviewReason=synthetic?'Sample only':positionReview(row,duplicate,sameIsin);
    const pendingEligible=!synthetic&&pendingDelivery(row,duplicate,sameIsin);
    const reportedCost=reviewReason?null:amount(row.quantity,row.averagePrice);
    const reportedValue=reviewReason?null:amount(row.quantity,row.lastPrice);
    let importReview = 'not_new';
    if (synthetic) importReview = 'synthetic';
    else if (!existing&&sameIsin) importReview = 'identity';
    else if (status === 'broker_only') {
      if (!validIdentity(row)||sameIsin) importReview = 'identity';
      else if (reviewReason) importReview = 'position';
      else importReview = 'schema_gate';
    } else if (!existing) importReview = 'review';
    return { ...row, existing, status, importReview, reviewReason, pendingEligible, reportedCost, reportedValue };
  });
  return [...compared, ...workspace.filter(row => !seen.has(row)).map(existing => ({ symbol: existing.symbol, exchange: existing.exchange??'NSE', existing, status: 'workspace_only', importReview: 'not_new' }))];
}
