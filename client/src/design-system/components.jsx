import { Alert, Box, Button, Chip, CircularProgress, Paper, Stack, Typography, TableContainer } from '@mui/material';
import { formatPercent, changeTone, formatINR } from './formatters';

export function PageHeader({ title, description, actions }) {
  return <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ justifyContent: "space-between", alignItems: { xs: 'stretch', sm: 'flex-start' }, mb: 3 }}>
    <Box sx={{ minWidth: 0 }}><Typography component="h1" sx={{fontSize:{xs:26,md:32},fontWeight:750,lineHeight:1.2}}>{title}</Typography>{description && <Typography variant="body2" sx={{ color: "text.secondary", mt: .5 }}>{description}</Typography>}</Box>
    {actions && <Box sx={{ flexShrink: 0 }}>{actions}</Box>}
  </Stack>;
}
export function MetricCard({ label, value, detail, color = 'text.primary', icon }) {
  return <Paper variant="outlined" sx={{p:{xs:1.5,md:2.5},minWidth:0,height:'100%',boxSizing:'border-box',borderRadius:2}}>
    <Stack direction="row" sx={{alignItems:'center',justifyContent:'space-between'}} spacing={1}><Typography variant="body2" sx={{color:'text.secondary',fontWeight:600}}>{label}</Typography>{icon&&<Box sx={{color,display:'flex','& svg':{fontSize:18}}}>{icon}</Box>}</Stack>
    <Typography component="div" sx={{color,mt:1,fontSize:{xs:19,sm:24,md:28},fontWeight:750,lineHeight:1.25,fontVariantNumeric:'tabular-nums',overflowWrap:'anywhere'}}>{value??'—'}</Typography>
    {detail&&<Typography variant="body2" sx={{color:'text.secondary',mt:.75}}>{detail}</Typography>}
  </Paper>;
}
export function PercentChange({ value }) { return <Typography component="span" variant="body2" sx={{ color: changeTone(value), fontWeight: 600, whiteSpace: 'nowrap' }}>{formatPercent(value)}</Typography>; }
export function PriceDisplay({ value }) { return <Typography component="span" variant="body2" sx={{ whiteSpace: 'nowrap' }}>{formatINR(value)}</Typography>; }
export function StockIdentity({ symbol, sector }) { return <Box><Typography variant="body2" sx={{ fontWeight: 650 }}>{symbol}</Typography>{sector && <Typography variant="caption" sx={{ color: "text.secondary" }}>{sector}</Typography>}</Box>; }
export function DataStatus({ status, date }) {
  const labels = { pending: 'Pending data', delayed: 'Data delayed', unavailable: 'Unavailable', current: 'Current', unknown: 'Status unknown' };
  return <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}><Chip size="small" variant="outlined" label={labels[status] || labels.unknown} color={status === 'delayed' ? 'warning' : 'default'} />{date && <Typography variant="caption" sx={{ color: "text.secondary" }}>{date}</Typography>}</Stack>;
}
export function StatePanel({ kind = 'empty', title, detail, onRetry }) {
  if (kind === 'loading') return <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }} role="status"><CircularProgress size={24} /><Typography variant="body2" sx={{ mt: 1 }}>{title || 'Loading…'}</Typography></Paper>;
  if (kind === 'error') return <Alert severity="error" action={onRetry && <Button color="inherit" size="small" onClick={onRetry}>Retry</Button>}>{title}{detail && ' — ' + detail}</Alert>;
  return <Paper variant="outlined" sx={{ p: 3 }}><Typography variant="h6">{title}</Typography>{detail && <Typography variant="body2" sx={{ color: "text.secondary", mt: .5 }}>{detail}</Typography>}</Paper>;
}
export function FinancialTable({ children, minWidth = 620 }) { return <TableContainer tabIndex={0} component={Paper} variant="outlined" sx={{ '& table': { minWidth, fontVariantNumeric:'tabular-nums' }, '& .MuiTableCell-head':{fontWeight:650,backgroundColor:'action.hover'}, overflowX:'auto',borderRadius:2 }}>{children}</TableContainer>; }
export function ChartContainer({ title, detail, children }) { return <Paper variant="outlined" sx={{ p: 2, minWidth: 0 }}><Typography variant="h6">{title}</Typography>{detail && <Typography variant="caption" sx={{ color: "text.secondary" }}>{detail}</Typography>}<Box sx={{ mt: 2, minWidth: 0 }}>{children}</Box></Paper>; }
