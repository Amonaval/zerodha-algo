import {Box,Typography} from '@mui/material';
import {rupees} from './portfolioCostMath';
import {signedMoney} from './marketPulseMath';
export default function BrokerValue({valuation}){
  if(!valuation||valuation.value===null)return null;
  return <Box sx={{borderTop:1,borderColor:'divider',pt:1.5,mt:1.5}}>
    <Typography variant="body2" color="text.secondary">{valuation.complete?'Zerodha reported value':'Zerodha reported value (covered holdings)'}</Typography>
    <Typography variant="h5">{rupees(valuation.value)}</Typography>
    {valuation.profit!==null&&<Typography color={valuation.profit>=0n?'success.main':'error.main'}>Unrealised gain/loss at broker marks: {signedMoney(valuation.profit)}</Typography>}
    <Typography variant="caption" color="text.secondary">{valuation.covered}/{valuation.total} broker rows priced · Last reported prices, undated. Not combined with dated closing prices.</Typography>
  </Box>;
}
