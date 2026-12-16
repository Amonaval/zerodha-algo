import { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid,
  Button,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  LinearProgress,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  List,
  ListItem,
  ListItemText
} from '@mui/material';
import LibraryBooks from '@mui/icons-material/LibraryBooks';
import ExpandMore from '@mui/icons-material/ExpandMore';
import CheckCircle from '@mui/icons-material/CheckCircle';
import Info from '@mui/icons-material/Info';
import axios from 'axios';

const API_BASE_URL = __EQUITYSAAR_API_ORIGIN__;

const getRiskColor = (risk = '') => {
  switch (risk.toLowerCase()) {
    case 'low':
      return 'success';
    case 'medium':
      return 'warning';
    case 'high':
      return 'error';
    default:
      return 'default';
  }
};

const StrategyLibrary = ({ profileName, onStrategyAdopted }) => {
  const [strategies, setStrategies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedStrategy, setSelectedStrategy] = useState(null);
  const [adopting, setAdopting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    loadStrategies();
  }, []);

  const loadStrategies = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await axios.get(`${API_BASE_URL}/api/profiles/library/strategies`);
      if (response.data.success) {
        setStrategies(response.data.strategies);
      }
    } catch (err) {
      console.error('Failed to load strategies:', err);
      setError('Failed to load strategy library');
    } finally {
      setLoading(false);
    }
  };

  const handleAdoptStrategy = async () => {
    if (!profileName) {
      setError('Please select a profile first');
      return;
    }

    if (!selectedStrategy) return;

    setAdopting(true);
    setError(null);
    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/profiles/${profileName}/strategies/adopt`,
        { strategyName: selectedStrategy.name }
      );

      if (response.data.success) {
        setSuccess(`Strategy "${selectedStrategy.name}" adopted successfully!`);
        setSelectedStrategy(null);
        if (onStrategyAdopted) {
          onStrategyAdopted(selectedStrategy);
        }
      }
    } catch (err) {
      console.error('Failed to adopt strategy:', err);
      setError(err.response?.data?.error || 'Failed to adopt strategy');
    } finally {
      setAdopting(false);
    }
  };

  if (loading) {
    return <LinearProgress />;
  }

  return (
    <Box>
      <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 3 }}>
        <LibraryBooks color="primary" fontSize="large" />
        <Box>
          <Typography variant="h5" sx={{ fontWeight: "bold" }}>
            Strategy Library
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            Pre-built strategies with backtested results
          </Typography>
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {success && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess(null)}>
          {success}
        </Alert>
      )}

      <Grid container spacing={2}>
        {strategies.map((strategy, index) => (
          <Grid size={{ xs: 12, md: 6, lg: 4 }} key={index}>
            <Card 
              sx={{ 
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                transition: 'transform 0.2s',
                '&:hover': {
                  transform: 'translateY(-4px)',
                  boxShadow: 4
                }
              }}
            >
              <CardContent sx={{ flexGrow: 1 }}>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "start", mb: 1 }}>
                  <Typography variant="h6" sx={{ fontWeight: "bold" }}>
                    {strategy.name}
                  </Typography>
                  <Chip 
                    label={strategy.risk} 
                    size="small" 
                    color={getRiskColor(strategy.risk)}
                  />
                </Box>

                <Typography variant="body2" sx={{ color: "text.secondary", mb: '16px' }}>
                  {strategy.description}
                </Typography>

                {/* Performance Metrics */}
                <Box sx={{ mb: 2 }}>
                  <Grid container spacing={1}>
                    <Grid size={{ xs: 6 }}>
                      <Box>
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>
                          Win Rate <span style={{ fontStyle: 'italic', opacity: 0.6 }}>(illustrative)</span>
                        </Typography>
                        <Typography variant="h6" sx={{ color: "success.main", fontWeight: "bold" }}>
                          {strategy.backtest?.winRate ?? '—'}{strategy.backtest?.winRate != null && '%'}
                        </Typography>
                      </Box>
                    </Grid>
                    <Grid size={{ xs: 6 }}>
                      <Box>
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>
                          Avg Return
                        </Typography>
                        <Typography variant="h6" sx={{ color: "primary.main", fontWeight: "bold" }}>
                          {strategy.backtest?.avgReturn > 0 ? '+' : ''}{strategy.backtest?.avgReturn ?? '—'}{strategy.backtest?.avgReturn != null && '%'}
                        </Typography>
                      </Box>
                    </Grid>
                    <Grid size={{ xs: 6 }}>
                      <Box>
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>
                          Max Drawdown
                        </Typography>
                        <Typography variant="body2" sx={{ color: "error.main" }}>
                          {strategy.backtest?.maxDrawdown ?? '—'}{strategy.backtest?.maxDrawdown != null && '%'}
                        </Typography>
                      </Box>
                    </Grid>
                    <Grid size={{ xs: 6 }}>
                      <Box>
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>
                          Total Trades
                        </Typography>
                        <Typography variant="body2">
                          {strategy.backtest?.totalTrades ?? '—'}
                        </Typography>
                      </Box>
                    </Grid>
                  </Grid>
                </Box>

                {/* Quick Tips */}
                {strategy.tips && strategy.tips.length > 0 && (
                  <Accordion>
                    <AccordionSummary expandIcon={<ExpandMore />}>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                        <Info fontSize="small" color="info" />
                        <Typography variant="caption">Tips & Best Practices</Typography>
                      </Box>
                    </AccordionSummary>
                    <AccordionDetails>
                      <List dense>
                        {strategy.tips.map((tip, i) => (
                          <ListItem key={i}>
                            <ListItemText 
                              primary={tip}
                              slotProps={{ primary: { variant: 'caption' } }}
                            />
                          </ListItem>
                        ))}
                      </List>
                    </AccordionDetails>
                  </Accordion>
                )}

                <Button
                  fullWidth
                  variant="contained"
                  startIcon={<CheckCircle />}
                  onClick={() => setSelectedStrategy(strategy)}
                  sx={{ mt: 2 }}
                  disabled={!profileName}
                >
                  Adopt Strategy
                </Button>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Adoption Confirmation Dialog */}
      <Dialog 
        open={Boolean(selectedStrategy)} 
        onClose={() => !adopting && setSelectedStrategy(null)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          Adopt Strategy: {selectedStrategy?.name}
        </DialogTitle>
        <DialogContent>
          <Alert severity="info" sx={{ mb: 2 }}>
            This will add the strategy to your profile: <strong>{profileName}</strong>
          </Alert>

          <Typography variant="body2" sx={{ mb: '16px' }}>
            {selectedStrategy?.description}
          </Typography>

          <Box>
            <Typography variant="subtitle2" gutterBottom>
              Strategy Configuration:
            </Typography>
            <List dense>
              <ListItem>
                <ListItemText 
                  primary="Risk Level" 
                  secondary={selectedStrategy?.risk}
                />
              </ListItem>
              <ListItem>
                <ListItemText 
                  primary="Stop Loss" 
                  secondary={`${selectedStrategy?.config?.stopLoss}%`}
                />
              </ListItem>
              <ListItem>
                <ListItemText 
                  primary="Take Profit" 
                  secondary={`${selectedStrategy?.config?.takeProfit}%`}
                />
              </ListItem>
              <ListItem>
                <ListItemText 
                  primary="Position Size" 
                  secondary={`${selectedStrategy?.config?.positionSize || 1} lot(s)`}
                />
              </ListItem>
            </List>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelectedStrategy(null)} disabled={adopting}>
            Cancel
          </Button>
          <Button 
            onClick={handleAdoptStrategy} 
            variant="contained" 
            disabled={adopting}
            startIcon={adopting ? <LinearProgress size={20} /> : <CheckCircle />}
          >
            {adopting ? 'Adopting...' : 'Confirm Adoption'}
          </Button>
        </DialogActions>
      </Dialog>

      {!profileName && (
        <Alert severity="warning" sx={{ mt: 2 }}>
          Please select a profile to adopt strategies
        </Alert>
      )}
    </Box>
  );
};

export default StrategyLibrary;
