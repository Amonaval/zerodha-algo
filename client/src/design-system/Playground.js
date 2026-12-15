import React from 'react';
import { Box, Grid, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { PageHeader, MetricCard, PriceDisplay, PercentChange, DataStatus, StatePanel, FinancialTable, StockIdentity, ChartContainer } from './components';

export default function Playground() {
  return <Box><PageHeader title="Design system" description="Internal UI samples • illustrative values only" />
    <Stack spacing={3}>
      <Grid container spacing={2}>{[['Coverage', '18 / 20'], ['Sample return', '+2.40%'], ['Unavailable', '—']].map(([label, value]) => <Grid item xs={12} sm={4} key={label}><MetricCard label={label} value={value} detail="Illustrative" /></Grid>)}</Grid>
      <FinancialTable><Table size="small"><TableHead><TableRow><TableCell>Sample stock</TableCell><TableCell align="right">Price</TableCell><TableCell align="right">Change</TableCell><TableCell>Data</TableCell></TableRow></TableHead><TableBody>{[0, 1, 2, 3].map((n) => <TableRow key={n}><TableCell><StockIdentity symbol={'SAMPLE-' + n} sector="Illustrative" /></TableCell><TableCell align="right"><PriceDisplay value={n === 3 ? null : 1234.5} /></TableCell><TableCell align="right"><PercentChange value={[2.4, -1.3, 0, null][n]} /></TableCell><TableCell><DataStatus status={['current', 'delayed', 'pending', 'unavailable'][n]} /></TableCell></TableRow>)}</TableBody></Table></FinancialTable>
      <ChartContainer title="Chart surface" detail="No market data used"><Typography color="text.secondary">Responsive chart slot</Typography></ChartContainer>
      <StatePanel title="No information yet" detail="Add stocks to get started." />
      <StatePanel kind="loading" /><StatePanel kind="error" title="Example error" />
    </Stack>
  </Box>;
}
