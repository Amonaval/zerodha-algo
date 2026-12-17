import { useState, useCallback } from 'react';
import ServerTools from '../Access/ServerTools';
import {usePrivateScope} from '../../services/PrivateQueryProvider';
import BrokerConnection from './BrokerConnection';
import ScopedBrokerConnection from './ScopedBrokerConnection';
import BrowserProfiles from '../Access/BrowserProfiles';
import SamplePlayground from '../Access/SamplePlayground';
import ScopedPreferences from './ScopedPreferences';
import GuestImport,{WorkspaceBackup} from './GuestImport';
import MarketDataSettings from './MarketDataSettings';
import { PageHeader } from '../../design-system/components';
import {
  Box,
  Alert,
  Tabs,
  Tab,
  Paper
} from '@mui/material';
import LibraryBooks from '@mui/icons-material/LibraryBooks';
import Telegram from '@mui/icons-material/Telegram';
import AccountBalance from '@mui/icons-material/AccountBalance';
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

const Settings = ({browser=false,verified=false,sample=false}) => {
  const scope=usePrivateScope();
  const [tabValue, setTabValue] = useState(0);
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [profileConfig, setProfileConfig] = useState(null);

  const handleProfileChange = useCallback((profileName, config) => {
    setSelectedProfile(profileName);
    setProfileConfig(config);
  }, []);

  return (
    <Box>
      <PageHeader title="Profile & settings" description="Manage your profile, Zerodha connection, paper trades and backups." />

      {sample?<Alert severity="info">Sample workspace: no real broker connection or external orders.</Alert>:(browser||verified)&&<ScopedBrokerConnection verified={verified}/>}
      {!browser&&!verified&&<BrokerConnection scope={scope} />}
      <Box sx={{mt:2}}><ScopedPreferences/></Box>
      <PaperTradingDashboard scoped/>
      <Alert severity="info">Review saved rules under Alerts and Strategy builder. Automatic notifications and execution are unavailable.</Alert>
      {verified&&<GuestImport/>}
      {!browser&&<WorkspaceBackup/>}
      {!verified&&!sample&&<BrowserProfiles active={browser} />}
      <SamplePlayground verified={verified}/>
      {!browser&&!verified&&<>
      <ServerTools><MarketDataSettings />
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
      </Paper></ServerTools></>}
    </Box>
  );
};

export default Settings;
