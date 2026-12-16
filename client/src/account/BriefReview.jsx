import { useState } from 'react';
import { Alert,Button,Stack,Typography } from '@mui/material';
export default function BriefReview({pulse,market}){
  const [reviewed,setReviewed]=useState(false);
  const [feedback,setFeedback]=useState(null);
  return <Stack component="section" aria-label="Review completion" spacing={1}>
    <Typography variant="h3">Finish your briefing</Typography>
    <Typography variant="body2" color="text.secondary">Review the items that matter to you. Missing observations or events are not evidence of a quiet market.</Typography>
    {!reviewed?<Button variant="contained" sx={{alignSelf:'flex-start'}} onClick={()=>setReviewed(true)}>Mark briefing reviewed</Button>:<>
      <Alert severity="info">Briefing reviewed. {pulse.covered}/{pulse.total} stock close comparisons supplied. {market?.events&&!market.events.stale?'Event review is limited to supplied disclosures.':'Current company-event coverage is unavailable or historical.'}</Alert>
      <Typography fontWeight={600}>Was this briefing useful?</Typography>
      <Stack direction="row" sx={{gap:1,flexWrap:'wrap'}}>
        <Button variant={feedback==='useful'?'contained':'outlined'} aria-pressed={feedback==='useful'} onClick={()=>setFeedback('useful')}>Useful</Button>
        <Button variant={feedback==='not_useful'?'contained':'outlined'} aria-pressed={feedback==='not_useful'} onClick={()=>setFeedback('not_useful')}>Not useful</Button>
      </Stack>
      {feedback&&<Typography role="status" variant="body2">Feedback selected for this view only; not sent or stored. Share your experience directly with the pilot operator.</Typography>}
      <Button size="small" sx={{alignSelf:'flex-start'}} onClick={()=>{setReviewed(false);setFeedback(null);}}>Review again</Button>
    </>}
    <Typography variant="caption" color="text.secondary">Completion and feedback reset when the supplied briefing changes or you leave this page. No usage metrics collected.</Typography>
  </Stack>;
}
