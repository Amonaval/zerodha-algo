import { Box, Alert } from '@mui/material';
import { PageHeader } from '../../design-system/components';

// Until a route has an account-scoped adapter, keep its navigation and heading
// but never mount the legacy component or imply a zero balance/empty watchlist.
export default function ScopedPage({ title }) {
  return <Box><PageHeader title={title} /><Alert severity="info">This screen's account-scoped data is not available yet. Your existing local profile data has not been changed.</Alert></Box>;
}
