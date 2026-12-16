import { Box, Alert } from '@mui/material';
import { PageHeader } from '../../design-system/components';

// An authenticated session can outlive access to its private store.
export default function ScopedPage({ title }) {
  return <Box><PageHeader title={title} /><Alert severity="info">Private storage is unavailable. Check your account connection and retry. Your other profiles remain separate.</Alert></Box>;
}
