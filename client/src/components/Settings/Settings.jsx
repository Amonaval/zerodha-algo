import { useState, useCallback } from 'react';
import BrokerConnection from './BrokerConnection';
import ScopedBrokerConnection from './ScopedBrokerConnection';
import BrowserProfiles from '../Access/BrowserProfiles';
import ScopedPreferences from './ScopedPreferences';
import GuestImport from './GuestImport';
import MarketDataSettings from './MarketDataSettings';
import { PageHeader } from '../../design-system/components';
import {
  Box,
  Alert,
  Tabs,
  Tab,
  Paper
} from '@mui/material';
import {
  LibraryBooks,
  Telegram,
  AccountBalance
} from '@mui/icons-material';
import ProfileSelector from '../ProfileSelector/ProfileSelector';
import StrategyLibrary from '../StrategyLibrary/StrategyLibrary';
import TelegramSettings from '../TelegramSettings/TelegramSettings';
import PaperTradingDashboard from '../PaperTradingDashboard/PaperTradingDashboard';

function TabPanel({ children, value, index }) {
  return (
    <div role="tabpanel" hidden={value !== index}>
      {value === index && <Box sx={{ pt: 3 }}>{children}</Box>}
    </div>
  );
}

const Settings = ({browser=false,verified=false}) => {
  const [tabValue, setTabValue] = useState(0);
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [profileConfig, setProfileConfig] = useState(null);

  const handleProfileChange = useCallback((profileName, config) => {
    setSelectedProfile(profileName);
    setProfileConfig(config);
  }, []);

  return (
    <Box>
      <PageHeader title="Profile & settings" description="Manage your profile, strategy library, paper trading and notification preferences." />

      {!verified&&<BrowserProfiles active={browser} />}
      {verified&&<GuestImport/>}
      {(browser||verified)&&<><ScopedBrokerConnection verified={verified}/><ScopedPreferences/><PaperTradingDashboard scoped/><Alert severity="info">Saved alert definitions and strategy drafts are available in their original pages. Automated notifications and execution remain pending.</Alert></>}
      {!browser&&!verified&&<><BrokerConnection />
      <MarketDataSettings />
      {/* Profile Selector at the top */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <ProfileSelector onProfileChange={handleProfileChange} />
      </Paper>

      {/* Tabs for different settings sections */}
      <Paper>
        <Tabs variant="scrollable" scrollButtons="auto"
          value={tabValue}
          onChange={(e, newValue) => setTabValue(newValue)}
          sx={{ borderBottom: 1, borderColor: 'divider' }}
        >
          <Tab icon={<AccountBalance />} label="Paper Trading" iconPosition="start" />
          <Tab icon={<LibraryBooks />} label="Strategy Library" iconPosition="start" />
          <Tab icon={<Telegram />} label="Telegram" iconPosition="start" />
        </Tabs>

        <Box sx={{ p: 3 }}>
          <TabPanel value={tabValue} index={0}>
            <PaperTradingDashboard profileName={selectedProfile} />
          </TabPanel>

          <TabPanel value={tabValue} index={1}>
            <StrategyLibrary 
              profileName={selectedProfile}
              onStrategyAdopted={(strategy) => {
                // console.log('Strategy adopted:', strategy);
              }}
            />
          </TabPanel>

          <TabPanel value={tabValue} index={2}>
            <TelegramSettings 
              profileName={selectedProfile}
              initialConfig={profileConfig}
            />
          </TabPanel>
        </Box>
      </Paper></>}
    </Box>
  );
};

export default Settings;
