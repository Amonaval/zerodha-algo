const { getKiteInstance, kiteConfig, setAccessToken } = require('../config/kite.config');
const { KiteConnect } = require('kiteconnect');
const logger = require('../utils/logger');
const safeError = require('../utils/safe-error');


class AuthService {
  constructor() {
    this.kite = getKiteInstance();
    this.session=null;
    this.generation=0;
  }

  /**
   * Generate login URL for Kite Connect authentication
   * Step 1: Redirect user to this URL
   */
  getLoginURL() {
    if (!kiteConfig.apiKey) {
      throw new Error('KITE_API_KEY not configured');
    }

    const loginUrl = `https://kite.zerodha.com/connect/login?api_key=${kiteConfig.apiKey}`;
    
    logger.info('Kite login URL generated');
    return loginUrl;
  }

  /**
   * Generate access token from request token
   * Step 2: After user authorizes, Kite redirects with request_token
   * 
   * @param {string} requestToken - The request token from Kite redirect
   * @returns {Promise<Object>} Access token response
   */
  async generateAccessToken(requestToken) {
    try {
      if (!requestToken) {
        throw new Error('Request token is required');
      }

      if (!kiteConfig.apiKey || !kiteConfig.apiSecret) {
        throw new Error('KITE_API_KEY and KITE_API_SECRET must be configured');
      }

      logger.info('Generating access token from request token...');

      const generation=++this.generation;
      // The SDK mutates its own token before resolving. Exchange on a disposable
      // client so an obsolete response cannot silently reauthenticate the operator.
      const client=new KiteConnect({api_key:kiteConfig.apiKey,debug:false,timeout:10000});
      const response=await client.generateSession(requestToken,kiteConfig.apiSecret);
      if (!response?.access_token||generation!==this.generation)throw Error('Broker session unavailable');
      this.session={user_id:response.user_id,user_name:response.user_name,generated_at:new Date().toISOString()};
      // Set access token in Kite instance
      setAccessToken(response.access_token);

      return {
        success: true,
        data: {
          user_id: response.user_id,
          user_name: response.user_name
        }
      };

    } catch (error) {
      logger.error('Error generating access token:', safeError(error));
      throw error;
    }
  }

  // Compatibility endpoint exposes metadata about this process only.
  async loadSavedAccessToken() {
    return this.session;
  }

  /**
   * Validate if current access token is valid
   */
  async validateAccessToken() {
    try {
      await this.kite.getProfile();
      return true;
    } catch (error) {
      logger.error('❌ Access token is invalid or expired');
      return false;
    }
  }

  /**
   * Invalidate session (logout)
   */
  async invalidateSession() {
    try {
      const generation=++this.generation;
      this.session=null;
      try{await this.kite.invalidateAccessToken();}
      finally{if(generation===this.generation)setAccessToken(null);}
      logger.info('Session invalidated successfully');
      return true;
    } catch (error) {
      logger.error('Error invalidating session:', safeError(error));
      throw error;
    }
  }

  /**
   * Get current session info
   */
  async getSessionInfo() {
    try {
      const profile = await this.kite.getProfile();
      const margins = await this.kite.getMargins();
      
      return {
        user_id: profile.user_id,
        user_name: profile.user_name,
        user_type: profile.user_type,
        email: profile.email,
        broker: profile.broker,
        available_cash: margins.equity.available.cash,
        exchanges: profile.exchanges
      };
    } catch (error) {
      logger.error('Error getting session info:', safeError(error));
      throw error;
    }
  }
}

module.exports = new AuthService();
