import { useLocation } from 'react-router';
import { Accordion, AccordionSummary, AccordionDetails, Typography, Box } from '@mui/material';
import ExpandMore from '@mui/icons-material/ExpandMore';
import HelpOutlineOutlined from '@mui/icons-material/HelpOutlineOutlined';
import { HELP } from './helpContent';

// Collapsed “How this page works” panel shown above every page that has help text.
export default function PageHelp() {
  const { pathname } = useLocation();
  const h = HELP[pathname];
  if (!h) return null;

  return (
    <Accordion key={pathname} disableGutters variant="outlined" sx={{ mb: 2 }}>
      <AccordionSummary expandIcon={<ExpandMore />}>
        <HelpOutlineOutlined fontSize="small" sx={{ mr: 1, color: 'info.main' }} />
        <Typography variant="body2">How {h.title} works — what it is, how to use it, what to expect</Typography>
      </AccordionSummary>
      <AccordionDetails>
        <Section label="What it is"><Typography variant="body2">{h.what}</Typography></Section>
        <Section label="How to use it">
          <Box component="ol" sx={{ m: 0, pl: 2.5 }}>
            {h.how.map((x, i) => <li key={i}><Typography variant="body2">{x}</Typography></li>)}
          </Box>
        </Section>
        <Section label="How it helps you"><Typography variant="body2">{h.value}</Typography></Section>
        {h.notes?.length > 0 && (
          <Section label="Good to know">
            <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
              {h.notes.map((x, i) => <li key={i}><Typography variant="body2" sx={{ color: "text.secondary" }}>{x}</Typography></li>)}
            </Box>
          </Section>
        )}
      </AccordionDetails>
    </Accordion>
  );
}

function Section({ label, children }) {
  return (
    <Box sx={{ mb: 1.5 }}>
      <Typography variant="caption" color="primary" sx={{ fontWeight: "bold", textTransform: 'uppercase' }}>{label}</Typography>
      {children}
    </Box>
  );
}
