import { Alert, Chip, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { reconcileHoldings } from './reconciliation';

const labels = {
  restricted:'Position needs review', matching:'Reported values match', different:'Values differ',
  pending:'Settlement pending', incomplete:'Incomplete quantity or cost', duplicate:'Repeated instrument',
  unsupported:'Outside NSE workspace', broker_only:'Broker only', workspace_only:'Workspace only'
};

export default function ReconciliationPreview({ holdings, workspaceHoldings, synthetic }) {
  const rows = reconcileHoldings(holdings, workspaceHoldings, synthetic);
  const matches=rows.filter(row=>row.status==='matching' && !row.reviewReason).length;
  const restricted=rows.filter(row=>row.reviewReason).length;
  return <Stack spacing={1.5}>
    <Typography variant="h3">Portfolio reconciliation</Typography>
    <Alert severity="info">
      Review against your saved NSE holdings. Nothing is imported, merged or deleted. Matching amounts do not prove ownership is the same; confirm overlaps in Portfolio Intelligence. T1 is shown separately. Reported broker prices may be undated and are not used as dated portfolio closes.
    </Alert>
    {synthetic && <Typography variant="caption">Sample holdings assume NSE and zero T1.</Typography>}
    <Typography variant="body2">{holdings.length} broker rows · {matches} matching saved records · {restricted} flagged</Typography>
    {!rows.length ? <Typography color="text.secondary">No holdings in either snapshot.</Typography> :
      <TableContainer><Table size="small" aria-label="Portfolio reconciliation">
        <TableHead><TableRow>
          <TableCell>Instrument</TableCell><TableCell>Broker qty / T1</TableCell>
          <TableCell>Broker avg. cost (₹)</TableCell><TableCell>Reported cost</TableCell>
          <TableCell>Broker value</TableCell><TableCell>Workspace qty</TableCell>
          <TableCell>Workspace avg. cost (₹)</TableCell><TableCell>Workspace source</TableCell>
          <TableCell>Comparison</TableCell>
        </TableRow></TableHead>
        <TableBody>{rows.map((row,index)=><TableRow key={index}>
          <TableCell><span>{row.exchange??'—'}:{row.symbol??'—'}</span>
            {row.isin && <Typography variant="caption" display="block">{row.isin}</Typography>}
          </TableCell>
          <TableCell>{row.quantity??'—'} / {row.t1Quantity??'—'}</TableCell>
          <TableCell>{row.averagePrice??'—'}</TableCell>
          <TableCell>{row.reportedCost??'—'}</TableCell>
          <TableCell>{row.reportedValue??(row.reviewReason||row.status==='workspace_only'?'—':'Price unavailable')}</TableCell>
          <TableCell>{row.existing?.quantity??'—'}</TableCell>
          <TableCell>{row.existing?.avgPrice??'—'}</TableCell>
          <TableCell>{row.existing?.source??'—'}</TableCell>
          <TableCell>
            <Chip size="small" label={row.exchange==='BSE'&&row.status==='unsupported'&&!row.reviewReason?'BSE holding':labels[row.status]} color={row.status==='matching'&&!row.reviewReason?'success':'default'} variant="outlined"/>
            {row.reviewReason&&<Typography variant="caption" display="block">{row.reviewReason}</Typography>}
          </TableCell>
        </TableRow>)}</TableBody>
      </Table></TableContainer>}
  </Stack>;
}
