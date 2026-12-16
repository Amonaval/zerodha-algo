import { useState } from 'react';
import { Alert,Box,Button,Chip,Stack,Typography } from '@mui/material';
const labels={filing:'Exchange disclosure',results:'Results',board_meeting:'Board meeting',corporate_action:'Corporate action'};
export default function CompanyEvents({market,brief}){
  const [expanded,setExpanded]=useState(false);
  const events=brief.available?market?.events:null;
  const total=brief.available?brief.uniqueCount:0;
  const covered=events&&!events.stale?events.coveredSymbols.length:0;
  const rows=events?[...events.items].sort((a,b)=>b.publishedDate.localeCompare(a.publishedDate)||a.eventDate.localeCompare(b.eventDate)||a.symbol.localeCompare(b.symbol)):[];
  return <Stack component="section" aria-label="Company developments" spacing={1.5}>
    <Typography variant="h3">Company developments</Typography>
    {!events?<Typography color="text.secondary">Company disclosure and event source unavailable. No conclusion about new announcements.</Typography>:<>
      <Typography variant="caption" color="text.secondary">{market.synthetic?'Synthetic demo · ':''}Supplied event review through {events.reviewedThrough} · {covered}/{total} stocks with supplied coverage. Not an exhaustive exchange scan.</Typography>
      {events.stale&&<Alert severity="warning">Event review is historical; current developments may be missing.</Alert>}
      {!rows.length?<Typography variant="body2" color="text.secondary">No relevant items in the supplied event list. Other disclosures may exist.</Typography>:<>
        {(expanded?rows:rows.slice(0,5)).map((row,i)=><Box key={row.symbol+':'+row.eventDate+':'+i} sx={{border:1,borderColor:'divider',borderRadius:1,p:1.5}}><Stack spacing={.5}>
          <Stack direction="row" sx={{gap:1,alignItems:'center',flexWrap:'wrap'}}><Typography fontWeight={700}>{row.symbol}</Typography><Chip size="small" variant="outlined" label={labels[row.type]||'Company event'}/></Stack>
          <Typography variant="body2">{row.title}</Typography>
          <Typography variant="caption" color="text.secondary">Published {row.publishedDate} · Event date {row.eventDate}</Typography>
          {row.url&&!market.synthetic?<Button component="a" href={row.url} target="_blank" rel="noopener noreferrer" size="small" sx={{alignSelf:'flex-start'}}>Original exchange source</Button>:<Typography variant="caption" color="text.secondary">Sample event; no real announcement linked.</Typography>}
        </Stack></Box>)}
        {rows.length>5&&<Button size="small" onClick={()=>setExpanded(!expanded)}>{expanded?'Show first five':'Show all '+rows.length+' events'}</Button>}
      </>}
    </>}
  </Stack>;
}
