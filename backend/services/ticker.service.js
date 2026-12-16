const KiteTicker = require('kiteconnect').KiteTicker;
const { kiteConfig, isDemoMode } = require('../config/kite.config');
const mockService = require('./mock.service');
const logger = require('../utils/logger');
const safeError = require('../utils/safe-error');
const Stock = require('../models/Stock.model');
const indicatorsService = require('./indicators.service');

class TickerService {
  constructor(io) {
    this.io = io;
    this.ticker = null;
    this.isConnectedFlag = false;
    this.subscriptions = new Map(); // client_id -> [tokens]
    this.allSubscribedTokens = new Set();
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = parseInt(process.env.MAX_RECONNECT_ATTEMPTS) || 10;
    this.reconnectInterval = parseInt(process.env.WS_RECONNECT_INTERVAL) || 5000;
    this.mockTickInterval = null;
    this.generation=0;
  }

  // Always reflects the current mode (the AppBar toggle can flip it at runtime).
  get demoMode() { return isDemoMode(); }

  /** Called after the demo/live toggle: drop the old feed and start the right one. */
  switchMode() {
    this.generation++;
    this.subscriptions.clear();
    this.io.disconnectSockets?.(true);
    this.stopMockTicker();
    if (this.ticker) {
      try { this.ticker.disconnect(); } catch (_) { /* already closed */ }
      this.ticker = null;
    }
    this.allSubscribedTokens.clear();
    this.isConnectedFlag = false;
    this.connect();
  }

  /**
   * Initialize and connect ticker
   */
  connect() {
    try {
      // Use mock ticker in demo mode
      if (this.demoMode) {
        logger.info('📊 Starting mock ticker (DEMO MODE)');
        this.isConnectedFlag = true;
        this.io.emit('ticker:connected', { status: 'connected', mode: 'demo' });
        this.startMockTicker();
        return;
      }

      if (!kiteConfig.apiKey || !kiteConfig.accessToken) {
        logger.error('Cannot connect ticker: Missing API key or access token');
        return;
      }

      this.ticker = new KiteTicker({
        api_key: kiteConfig.apiKey,
        access_token: kiteConfig.accessToken
      });

      this.setupEventHandlers();
      this.ticker.connect();
      
      logger.info('Ticker connecting...');
      
    } catch (error) {
      logger.error('Error initializing ticker:', safeError(error));
    }
  }

  /**
   * Setup ticker event handlers
   */
  setupEventHandlers() {
    const generation=++this.generation;
    const on=(event,handler)=>this.ticker.on(event,(...args)=>{
      if(generation===this.generation&&!this.demoMode)return handler(...args);
    });
    on('connect', () => {
      this.isConnectedFlag = true;
      this.reconnectAttempts = 0;
      logger.info('Ticker connected successfully');
      
      // Resubscribe to all tokens
      if (this.allSubscribedTokens.size > 0) {
        const tokens = Array.from(this.allSubscribedTokens);
        this.ticker.subscribe(tokens);
        this.ticker.setMode(this.ticker.modeFull, tokens);
        logger.info(`Resubscribed to ${tokens.length} instruments`);
      }
      
      // Notify all clients
      this.io.emit('ticker:connected', { status: 'connected' });
    });

    on('disconnect', (error) => {
      this.isConnectedFlag = false;
      logger.warn('Ticker disconnected:', safeError(error));
      
      this.io.emit('ticker:disconnected', { status: 'disconnected' });
      
      // Attempt to reconnect
      this.attemptReconnect();
    });

    on('error', (error) => {
      logger.error('Ticker error:', safeError(error));
      this.io.emit('ticker:error', { error: 'Ticker unavailable' });
    });

    on('close', () => {
      this.isConnectedFlag = false;
      logger.info('Ticker connection closed');
    });

    on('ticks', async (ticks) => {
      await this.handleTicks(ticks);
    });

    on('order_update', (order) => {
      logger.info('Order update received');
      // Legacy order data must never be broadcast to hosted profile clients.
      if (!require('../middleware/profile-auth').enabled()) this.io.emit('order:update', order);
    });
  }

  /**
   * Handle incoming ticks
   */
  async handleTicks(ticks) {
    const generation=this.generation;
    try {
      // Process each tick
      for (const tick of ticks) {
        // Update stock in database
        await this.updateStockData(tick);
        
        if(generation!==this.generation)return;
        for(const [id,tokens] of this.subscriptions){
          if(!tokens.includes(tick.instrument_token))continue;
          this.io.to(id).emit('tick:data',tick);
          this.io.to(id).emit('tick:update',tick);
        }
      }
      
    } catch (error) {
      logger.error('Error handling ticks:', safeError(error));
    }
  }

  /**
   * Update stock data in database
   */
  async updateStockData(tick) {
    // The stream can still be used for display without database-backed history.
    if (require('mongoose').connection.readyState !== 1) return;
    try {
      let stock = await Stock.findOne({ instrumentToken: tick.instrument_token });
      
      if (!stock) {
        // Create new stock entry
        stock = new Stock({
          instrumentToken: tick.instrument_token,
          tradingSymbol: tick.tradable ? 'UNKNOWN' : 'UNKNOWN',
          exchange: 'NSE' // Default, should be set properly
        });
      }
      
      // Update tick data
      await stock.updateTick(tick);
      
      // Add to history
      if (tick.last_price && tick.volume_traded) {
        await stock.addToHistory(tick.last_price, tick.volume_traded);
      }
      
      // Calculate indicators if we have enough history
      if (stock.history.length >= 14) {
        const indicators = indicatorsService.calculateAllIndicators(stock);
        stock.metrics = indicators;
        stock.lastCalculated = new Date();
        await stock.save();
      }
      
    } catch (error) {
      logger.error('Error updating stock data:', safeError(error));
    }
  }

  /**
   * Add subscription for a client
   */
  addSubscription(clientId, tokens) {
    if (!Array.isArray(tokens)) {
      tokens = [tokens];
    }
    
    // Add to client subscriptions
    const currentSubs = this.subscriptions.get(clientId) || [];
    const newSubs = [...new Set([...currentSubs, ...tokens])];
    this.subscriptions.set(clientId, newSubs);
    
    tokens=tokens.filter(token=>!this.allSubscribedTokens.has(token));
    if(!tokens.length)return;
    // Add to all subscribed tokens
    tokens.forEach(token => this.allSubscribedTokens.add(token));
    
    // Subscribe via ticker if connected
    if (this.isConnectedFlag && this.ticker) {
      this.ticker.subscribe(tokens);
      this.ticker.setMode(this.ticker.modeFull, tokens);
      logger.debug(`Subscribed to ${tokens.length} instruments`);
    }
  }

  /**
   * Remove subscription for a client
   */
  removeSubscription(clientId, tokens) {
    if (!Array.isArray(tokens)) {
      tokens = [tokens];
    }
    
    const currentSubs = this.subscriptions.get(clientId) || [];
    const newSubs = currentSubs.filter(t => !tokens.includes(t));
    
    if (newSubs.length > 0) {
      this.subscriptions.set(clientId, newSubs);
    } else {
      this.subscriptions.delete(clientId);
    }
    
    // Check if any other client is subscribed to these tokens
    tokens.forEach(token => {
      const isSubscribedByOthers = Array.from(this.subscriptions.values())
        .some(subs => subs.includes(token));
      
      if (!isSubscribedByOthers) {
        this.allSubscribedTokens.delete(token);
        
        // Unsubscribe from ticker
        if (this.isConnectedFlag && this.ticker) {
          this.ticker.unsubscribe([token]);
          logger.info(`Unsubscribed from token: ${token}`);
        }
      }
    });
  }

  /**
   * Remove all subscriptions for a client
   */
  removeClient(clientId) {
    const tokens = this.subscriptions.get(clientId) || [];
    if (tokens.length > 0) {
      this.removeSubscription(clientId, tokens);
    }
    this.subscriptions.delete(clientId);
  }

  /**
   * Attempt to reconnect
   */
  attemptReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      logger.error('Max reconnection attempts reached. Giving up.');
      return;
    }
    
    this.reconnectAttempts++;
    
    logger.info(`Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);
    
    const generation=this.generation;
    setTimeout(() => {
      if(this.generation===generation&&!this.demoMode&&!this.isConnectedFlag)this.connect();
    }, this.reconnectInterval);
  }

  /**
   * Start mock ticker for demo mode
   */
  startMockTicker() {
    if (this.mockTickInterval) {
      clearInterval(this.mockTickInterval);
    }

    // Generate mock ticks every 1 second
    this.mockTickInterval = setInterval(() => {
      if (this.allSubscribedTokens.size > 0) {
        const ticks = [];
        this.allSubscribedTokens.forEach(token => {
          const tick = mockService.generateTick(token);
          if (tick) {
            ticks.push(tick);
          }
        });

        if (ticks.length > 0) {
          this.handleTicks(ticks);
        }
      }
    }, 1000);

    logger.info('Mock ticker started, generating ticks every 1 second');
  }

  /**
   * Stop mock ticker
   */
  stopMockTicker() {
    if (this.mockTickInterval) {
      clearInterval(this.mockTickInterval);
      this.mockTickInterval = null;
      logger.info('Mock ticker stopped');
    }
  }

  /**
   * Disconnect ticker
   */
  disconnect() {
    this.generation++;
    this.isConnectedFlag=false;
    this.io.disconnectSockets?.(true);
    this.subscriptions.clear();
    this.allSubscribedTokens.clear();
    this.stopMockTicker();
    const old=this.ticker;
    this.ticker=null;
    old?.disconnect();
  }

  /**
   * Check if ticker is connected
   */
  isConnected() {
    return this.isConnectedFlag;
  }

  /**
   * Get all subscribed tokens
   */
  getSubscribedTokens() {
    return Array.from(this.allSubscribedTokens);
  }
}

module.exports = TickerService;
