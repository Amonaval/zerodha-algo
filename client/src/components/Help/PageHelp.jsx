import { useLocation } from 'react-router';
import { Box, Typography } from '@mui/material';
import { HELP } from './helpContent';

export default function PageHelp() {
  const { pathname } = useLocation();
  const help = HELP[pathname];
  if (!help || pathname==='/') return null;
  return <Box key={pathname} component="details" sx={{ mt: 3, maxWidth: '72ch' }}>
    <Typography component="summary" variant="body2" sx={{ cursor: 'pointer', color: 'primary.main', fontWeight: 600 }}>
      Help with {help[0]}
    </Typography>
    <Typography variant="body2" sx={{ mt: 1 }}>{help[1]}</Typography>
  </Box>;
}
