const VIX_BANDS = ['LOW', 'NORMAL', 'HIGH', 'EXTREME'];

function vixBand(vix) {
  if (vix == null || isNaN(vix)) return null;
  if (vix < 15) return 'LOW';
  if (vix < 20) return 'NORMAL';
  if (vix < 25) return 'HIGH';
  return 'EXTREME';
}

module.exports = { VIX_BANDS, vixBand };
