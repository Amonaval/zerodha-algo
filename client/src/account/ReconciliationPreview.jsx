import { Alert, Chip, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { reconcileHoldings } from './reconciliation';

const labels = { restricted:'Position needs review', matching:'Reported values match', different:'Values differ', pending:'T1 — review', incomplete:'Incomplete or unsupported values', duplicate:'Duplicate broker key', unsupported:'Unsupported exchange or symbol', broker_only:'Broker only', workspace_only:'Workspace only' };
const importLabels = { not_new:'Not a new holding', synthetic:'Sample only', identity:'Identity needs review', position:'Position or cost needs review', schema_gate:'Schema and identity review required', review:'Resolve comparison first' };
export default function ReconciliationPreview({ holdings, workspaceHoldings, synthetic }) {
  const rows = reconcileHoldings(holdings, workspaceHoldings, synthetic);
  return <Stack spacing={1.5}>
    <Typography variant="h3">Portfolio reconciliation</Typography>
    <Alert severity="info">Read-only comparison of the last fetched broker snapshot with your current workspace. Workspace records are NSE-only. Symbol and exchange matches are not ISIN verification. T1 appears separately. Used, pledged, financed or disputed positions require review. No import, merge or deletion is performed. Import review is advisory only; the existing workspace has no verified ISIN or broker provenance.</Alert>
    {synthetic && <Typography variant="caption">Synthetic fixture assumes NSE and zero T1; not a real broker statement.</Typography>}
    <Typography variant="body2">{rows.filter(row=>row.status==='matching').length} matching reported values · {rows.filter(row=>row.status!=='matching').length} to review</Typography>
    {!rows.length ? <Typography color="text.secondary">No holdings in either snapshot.</Typography> :
      <TableContainer><Table size="small" aria-label="Portfolio reconciliation"><TableHead><TableRow><TableCell>Instrument</TableCell><TableCell>Broker qty / T1</TableCell><TableCell>Broker avg. cost (₹)</TableCell><TableCell>Workspace qty</TableCell><TableCell>Workspace avg. cost (₹)</TableCell><TableCell>Workspace source</TableCell><TableCell>Comparison</TableCell><TableCell>Import review</TableCell></TableRow></TableHead><TableBody>
      {rows.map((row,index)=><TableRow key={index}><TableCell>{row.exchange??'—'}:{row.symbol??'—'}</TableCell><TableCell>{row.quantity??'—'} / {row.t1Quantity??'—'}</TableCell><TableCell>{row.averagePrice??'—'}</TableCell><TableCell>{row.existing?.quantity??'—'}</TableCell><TableCell>{row.existing?.avgPrice??'—'}</TableCell><TableCell>{row.existing?.source??'—'}</TableCell><TableCell><Chip size="small" label={labels[row.status]} color={row.status==='matching'?'success':'default'} variant="outlined"/></TableCell><TableCell>{row.isin && <Typography variant="caption" display="block">{row.isin}</Typography>}{importLabels[row.importReview]}</TableCell></TableRow>)}
      </TableBody></Table></TableContainer>}
  </Stack>;
}
