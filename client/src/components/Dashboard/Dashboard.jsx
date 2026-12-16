import ServerTools from '../Access/ServerTools';
import { useEffect, useState, useMemo } from 'react';
import { PageHeader, MetricCard } from '../../design-system/components';
import { useChartPalette } from '../../design-system/charts';
import {
  Grid,
  Paper,
  Typography,
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip
} from '@mui/material';
import TrendingUp from '@mui/icons-material/TrendingUp';
import TrendingDown from '@mui/icons-material/TrendingDown';
import ShowChart from '@mui/icons-material/ShowChart';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip as ReTooltip, ResponsiveContainer, Cell, ReferenceLine
} from 'recharts';
import apiService from '../../services/api.service';
import socketService from '../../services/socket.service';

import ScopedTradingDashboard from './ScopedTradingDashboard';

function Dashboard(){return <><ScopedTradingDashboard/><ServerTools><LegacyDashboard/></ServerTools></>;}

function LegacyDashboard() {
  const chart = useChartPalette();
  const [stats, setStats] = useState({
    totalTrades: 0,
    completedTrades: 0,
    totalPnL: 0,
    successfulTrades: 0
  });
  const [positions, setPositions] = useState([]);
  const [recentTrades, setRecentTrades] = useState([]);
  const [activeStrategies, setActiveStrategies] = useState([]);
  const [signals, setSignals] = useState([]);
  const [orderHistory, setOrderHistory] = useState([]);
  const [journalTrades, setJournalTrades] = useState([]);

  useEffect(() => {
    loadDashboardData();

    // Listen for real-time signals
    socketService.on('strategy:signal', (signal) => {
      setSignals(prev => [signal, ...prev].slice(0, 10));
    });

    socketService.on('strategy:trade', (trade) => {
      loadDashboardData();
    });

    return () => {
      socketService.off('strategy:signal');
      socketService.off('strategy:trade');
    };
  }, []);

  const loadDashboardData = async () => {
    try {
      const [statsRes, positionsRes, tradesRes, strategiesRes, orderHistoryRes, journalRes] = await Promise.all([
        apiService.getTradeStats(),
        apiService.getPositions().catch(() => ({ data: { data: { net: [] } } })),
        apiService.getTrades(),
        apiService.getStrategies(),
        apiService.getOrderHistory(),
        apiService.getJournalTrades('amol').catch(() => ({ data: { trades: [] } }))
      ]);

      setOrderHistory(orderHistoryRes.data.data);
      setStats(statsRes.data.data);
      setPositions(positionsRes.data.data?.net || []);
      setRecentTrades(tradesRes.data.data.slice(0, 10));
      setActiveStrategies(strategiesRes.data.data.filter(s => s.isActive));
      setJournalTrades(journalRes.data?.trades || journalRes.data?.data || []);
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    }
  };

  // ── Daily P&L (last 14 days from journal trades) ──────────────────────────
  const dailyPnL = useMemo(() => {
    const map = {};
    journalTrades
      .filter(t => t.status === 'COMPLETE' && t.pnl !== undefined)
      .forEach(t => {
        const day = new Date(t.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
        map[day] = (map[day] || 0) + (t.pnl || 0);
      });
    return Object.entries(map)
      .map(([date, pnl]) => ({ date, pnl: Math.round(pnl * 100) / 100 }))
      .slice(-14);
  }, [journalTrades]);

  const StatCard = ({ title, value, icon, color, subtitle }) => <MetricCard label={title} value={value} detail={subtitle} icon={icon} color={color} />;

  return (
    <Box>
      <PageHeader title="Trading dashboard" description="Advanced positions, orders and strategy signals." />

      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard
            title="Total Trades"
            value={stats.totalTrades}
            icon={<ShowChart fontSize="large" />}
            color="primary.main"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard
            title="Active Strategies"
            value={activeStrategies.length}
            icon={<TrendingUp fontSize="large" />}
            color="info.main"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard
            title="Success Rate"
            value={stats.totalTrades > 0 
              ? `${Math.round((stats.successfulTrades / stats.totalTrades) * 100)}%`
              : '0%'}
            icon={<TrendingUp fontSize="large" />}
            color="success.main"
            subtitle={`${stats.successfulTrades} / ${stats.totalTrades}`}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard
            title="Total P&L"
            value={`₹${stats.totalPnL.toFixed(2)}`}
            icon={stats.totalPnL >= 0 ? <TrendingUp fontSize="large" /> : <TrendingDown fontSize="large" />}
            color={stats.totalPnL >= 0 ? 'success.main' : 'error.main'}
          />
        </Grid>
      </Grid>

      {/* ── Daily P&L Bar Chart ── */}
      {dailyPnL.length > 0 && (
        <Paper sx={{ p: 2, mb: 3 }}>
          <Typography variant="h6" gutterBottom>Daily P&L</Typography>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={dailyPnL} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: chart.text }} />
              <YAxis tickFormatter={v => `₹${v}`} tick={{ fontSize: 11, fill: chart.text }} />
              <ReTooltip
                contentStyle={chart.tooltip} labelStyle={{ color: chart.text }} itemStyle={{ color: chart.foreground }}
                formatter={v => [`₹${v}`, 'P&L']}
              />
              <ReferenceLine y={0} stroke={chart.grid} />
              <Bar dataKey="pnl" radius={[3, 3, 0, 0]}>
                {dailyPnL.map((d, i) => (
                  <Cell key={i} fill={d.pnl >= 0 ? chart.positive : chart.negative} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Paper>
      )}

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Recent Signals
            </Typography>
            <TableContainer sx={{ overflowX: 'auto', '& table': { minWidth: 640 } }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Time</TableCell>
                    <TableCell>Stock</TableCell>
                    <TableCell>Strategy</TableCell>
                    <TableCell>Price</TableCell>
                    <TableCell>RSI</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {signals.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} align="center">
                        No signals yet
                      </TableCell>
                    </TableRow>
                  ) : (
                    signals.map((signal, index) => (
                      <TableRow key={index}>
                        <TableCell>
                          {new Date(signal.timestamp).toLocaleTimeString()}
                        </TableCell>
                        <TableCell>{signal.stock.tradingSymbol}</TableCell>
                        <TableCell>{signal.strategyName}</TableCell>
                        <TableCell>₹{signal.signal.price?.toFixed(2)}</TableCell>
                        <TableCell>{signal.signal.rsi?.toFixed(2)}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Open Positions
            </Typography>
            <TableContainer sx={{ overflowX: 'auto', '& table': { minWidth: 640 } }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Symbol</TableCell>
                    <TableCell>Quantity</TableCell>
                    <TableCell>Avg Price</TableCell>
                    <TableCell>P&L</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {positions.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} align="center">
                        No open positions
                      </TableCell>
                    </TableRow>
                  ) : (
                    positions.map((position, index) => (
                      <TableRow key={index}>
                        <TableCell>{position.tradingsymbol}</TableCell>
                        <TableCell>{position.quantity}</TableCell>
                        <TableCell>₹{position.average_price}</TableCell>
                        <TableCell>
                          <Chip
                            label={`₹${position.pnl.toFixed(2)}`}
                            color={position.pnl >= 0 ? 'success' : 'error'}
                            size="small"
                          />
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12 }}>
          <Paper sx={{ p: 2 }}> 
            <Typography variant="h6" gutterBottom>
              Order History
            </Typography>
            <TableContainer sx={{ overflowX: 'auto', '& table': { minWidth: 640 } }}>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Time</TableCell> 
                    <TableCell>Symbol</TableCell>
                    <TableCell>Type</TableCell>
                    <TableCell>Quantity</TableCell>   
                    <TableCell>Price</TableCell>
                    <TableCell>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {orderHistory.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} align="center">
                        No orders yet
                      </TableCell>
                    </TableRow>
                  ) : (
                    orderHistory.map((order) => (
                      <TableRow key={order._id || order.order_id}>
                        <TableCell>
                          {new Date(order.order_timestamp || order.createdAt).toLocaleString()}
                        </TableCell>
                        <TableCell>{order.tradingsymbol || order.tradingSymbol}</TableCell>
                        <TableCell>
                          <Chip
                            label={order.transaction_type || order.transactionType}
                            color={(order.transaction_type || order.transactionType) === 'BUY' ? 'success' : 'error'}
                            size="small"
                          />
                        </TableCell>
                        <TableCell>{order.quantity}</TableCell>
                        <TableCell>₹{order.price?.toFixed(2) || order.average_price?.toFixed(2) || '-'}</TableCell>
                        <TableCell>
                          <Chip label={order.status} size="small" />
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12 }}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Recent Trades
            </Typography>
            <TableContainer sx={{ overflowX: 'auto', '& table': { minWidth: 640 } }}>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Time</TableCell>
                    <TableCell>Symbol</TableCell>
                    <TableCell>Type</TableCell>
                    <TableCell>Quantity</TableCell>
                    <TableCell>Price</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>P&L</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {recentTrades.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} align="center">
                        No trades yet
                      </TableCell>
                    </TableRow>
                  ) : (
                    recentTrades.map((trade) => (
                      <TableRow key={trade._id}>
                        <TableCell>
                          {new Date(trade.createdAt).toLocaleString()}
                        </TableCell>
                        <TableCell>{trade.tradingSymbol}</TableCell>
                        <TableCell>
                          <Chip
                            label={trade.transactionType}
                            color={trade.transactionType === 'BUY' ? 'success' : 'error'}
                            size="small"
                          />
                        </TableCell>
                        <TableCell>{trade.quantity}</TableCell>
                        <TableCell>₹{trade.averagePrice?.toFixed(2) || '-'}</TableCell>
                        <TableCell>
                          <Chip label={trade.status} size="small" />
                        </TableCell>
                        <TableCell>
                          {trade.pnl !== 0 && (
                            <Chip
                              label={`₹${trade.pnl.toFixed(2)}`}
                              color={trade.pnl >= 0 ? 'success' : 'error'}
                              size="small"
                            />
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}

export default Dashboard;
