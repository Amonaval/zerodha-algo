const { getKiteInstance, isDemoMode, isDemoModeDb } = require('../config/kite.config');
const mockService = require('./mock.service');
const logger = require('../utils/logger');
const { RateLimiter, validateOrderParams, isMarketOpen } = require('../utils/helpers');
const Trade = require('../models/Trade.model');
const memoryStore = require('./memory-store.service');
const paperTradingService = require('./paper-trading.service');
const telegramService = require('./telegram.service');
const profileService = require('./profile.service');

const liveDisabled=()=>({success:false,code:'live_execution_disabled',message:'Real order execution is disabled. Use paper trading.'});
const unsupportedMutation=()=>Object.assign(Error('Order modification, cancellation and bracket execution are unavailable in this read-only application.'),{code:'live_execution_disabled',status:403});

class OrderService {
  constructor() {
    this.rateLimiter = new RateLimiter(10, 1000);
    this.pendingOrders = new Map();
  }

  get kite() { return getKiteInstance(); }
  get demoMode() { return isDemoMode(); }

  /**
   * Place an order
   */
  async placeOrder(orderParams, strategyId = null, signalData = null, profileName = null) {
    let trade;
    const demo=this.demoMode;
    try {
      // The application is read-only, even when legacy access and automation
      // flags are both enabled. A captured demo choice cannot turn into Kite
      // execution if the data mode changes while an async write is pending.
      if(!demo&&(!profileName||process.env.ENABLE_LEGACY_BROKER!=='true'))return liveDisabled();
      // Validate order parameters
      validateOrderParams(orderParams);
      
      // Get profile config if provided
      let profileConfig = null;
      if (profileName) {
        try {
          profileConfig = await profileService.getProfileConfig(profileName);
        } catch (error) {
          logger.warn(`Profile ${profileName} not found, using defaults`);
        }
      }
      
      // Check if paper trading is enabled for this profile
      const isPaperTrading = profileConfig?.trading?.paperTrading === true;
      if(!demo&&!isPaperTrading)return liveDisabled();
      
      // Check if auto-trading is enabled
      if (process.env.ENABLE_AUTO_TRADING !== 'true') {
        logger.warn('Auto-trading is disabled. Order not placed.');
        return {
          success: false,
          message: 'Auto-trading is disabled'
        };
      }
      
      // Check if market is open
      if (!isMarketOpen()) {
        logger.warn('Market is closed. Order not placed.');
        return {
          success: false,
          message: 'Market is closed'
        };
      }
      
      const tradeData = {
        userId: 'default',
        profileName,
        strategyId,
        strategyName: strategyId ? 'Strategy' : 'Manual',
        tradingSymbol: orderParams.tradingsymbol,
        exchange: orderParams.exchange,
        transactionType: orderParams.transaction_type,
        quantity: orderParams.quantity,
        orderType: orderParams.order_type,
        product: orderParams.product,
        price: orderParams.price,
        triggerPrice: orderParams.trigger_price,
        stopLoss: orderParams.stopLoss,
        takeProfit: orderParams.takeProfit,
        placedAt: new Date(),
        status: 'PENDING',
        signalData
      };
      
      if (isDemoModeDb()) {
        trade = await memoryStore.create('trades', tradeData);
      } else {
        trade = new Trade(tradeData);
        await trade.save();
      }
      
      // Place only a simulated paper or mock order
      await this.rateLimiter.throttle();
      
      let response;
      if (isPaperTrading) {
        // Use paper trading service
        response = await paperTradingService.placeOrder({
          tradingSymbol: orderParams.tradingsymbol,
          transactionType: orderParams.transaction_type,
          quantity: orderParams.quantity,
          orderType: orderParams.order_type,
          price: orderParams.price,
          product: orderParams.product
        });
        
        if (!response.success) {
          throw new Error(response.error || 'Paper trading order failed');
        }
        
        // Convert paper trading response to Kite-like format
        response = {
          order_id: response.orderId,
          status: 'COMPLETE'
        };
      } else {
        // The non-paper branch was admitted only with captured demo mode.
        response = await mockService.placeOrder(orderParams.variety || 'regular', orderParams);
      }
      
      // Update trade with order ID
      if (isDemoModeDb()) {
        trade = await memoryStore.update('trades', trade._id, {
          orderId: response.order_id,
          status: 'OPEN'
        });
      } else {
        trade.orderId = response.order_id;
        trade.status = 'OPEN';
        await trade.save();
      }
      
      this.pendingOrders.set(response.order_id, trade._id);
      
      logger.info(`${isPaperTrading ? 'Paper' : 'Mock'} order placed successfully: ${response.order_id}`);
      
      // Send Telegram notification if configured
      if (profileConfig?.trading?.notifications?.telegram?.enabled) {
        const telegram = profileConfig.trading.notifications.telegram;
        if (telegram.onTradeExecuted) {
          telegramService.notifyTradeExecuted(telegram.chatId, {
            transactionType: orderParams.transaction_type,
            tradingSymbol: orderParams.tradingsymbol,
            quantity: orderParams.quantity,
            price: orderParams.price,
            strategyName: tradeData.strategyName,
            orderId: response.order_id
          });
        }
      }
      
      return {
        success: true,
        orderId: response.order_id,
        tradeId: trade._id,
        isPaperTrade: isPaperTrading
      };
      
    } catch (error) {
      logger.error('Error placing order:', error);
      
      // Update trade status to failed
      if (trade && trade._id) {
        if (isDemoModeDb()) {
          await memoryStore.update('trades', trade._id, {
            status: 'FAILED',
            errorMessage: error.message
          });
        } else {
          trade.status = 'FAILED';
          trade.errorMessage = error.message;
          await trade.save();
        }
      }
      
      throw error;
    }
  }

  /**
   * Modify an order
   */
  async modifyOrder() {
    throw unsupportedMutation();
  }

  /**
   * Cancel an order
   */
  async cancelOrder() {
    throw unsupportedMutation();
  }

  /**
   * Get order history
   */
  async getOrderHistory() {
    try {
      if (this.demoMode) {
        return mockService.getOrderHistory();
      }

      await this.rateLimiter.throttle();
      return await this.kite.getOrders();
    } catch (error) {
      logger.error('Error fetching order history:', error);
      throw error;
    }
  }

  /**
   * Get order details
   */
  async getOrderDetails(orderId) {
    try {
      await this.rateLimiter.throttle();
      return await this.kite.getOrderHistory(orderId);
    } catch (error) {
      logger.error('Error fetching order details:', error);
      throw error;
    }
  }

  /**
   * Get trades
   */
  async getTrades() {
    try {
      await this.rateLimiter.throttle();
      return await this.kite.getTrades();
    } catch (error) {
      logger.error('Error fetching trades:', error);
      throw error;
    }
  }

  /**
   * Update order status from order update
   */
  async updateOrderStatus(orderUpdate) {
    try {
      const trade = await Trade.findOne({ orderId: orderUpdate.order_id });
      
      if (!trade) {
        logger.warn(`Trade not found for order: ${orderUpdate.order_id}`);
        return;
      }
      
      const previousStatus = trade.status;
      trade.status = orderUpdate.status;
      
      if (orderUpdate.average_price) {
        trade.averagePrice = orderUpdate.average_price;
        trade.entryPrice = orderUpdate.average_price;
      }
      
      if (orderUpdate.status === 'COMPLETE') {
        trade.executedAt = new Date();
        
        // Check if this is an exit order (stop-loss or target hit)
        if (trade.profileName && (previousStatus === 'OPEN' || previousStatus === 'PENDING')) {
          const profileConfig = await profileService.getProfileConfig(trade.profileName);
          
          if (profileConfig?.trading?.notifications?.telegram?.enabled) {
            const telegram = profileConfig.trading.notifications.telegram;
            const currentPrice = orderUpdate.average_price || trade.averagePrice;
            const pnl = trade.transactionType === 'SELL' 
              ? ((currentPrice - trade.entryPrice) * trade.quantity)
              : ((trade.entryPrice - currentPrice) * trade.quantity);
            const pnlPercent = ((currentPrice - trade.entryPrice) / trade.entryPrice) * 100;
            
            // Check if stop-loss was hit
            if (trade.stopLoss && currentPrice <= (trade.entryPrice * (1 - trade.stopLoss/100))) {
              if (telegram.onStopLoss) {
                await telegramService.notifyStopLossHit(telegram.chatId, {
                  symbol: trade.tradingSymbol,
                  quantity: trade.quantity,
                  entryPrice: trade.entryPrice,
                  exitPrice: currentPrice,
                  stopLoss: trade.stopLoss,
                  loss: Math.abs(pnl),
                  lossPercent: Math.abs(pnlPercent)
                });
              }
            }
            // Check if target was hit
            else if (trade.takeProfit && currentPrice >= (trade.entryPrice * (1 + trade.takeProfit/100))) {
              if (telegram.onTarget) {
                await telegramService.notifyTargetReached(telegram.chatId, {
                  symbol: trade.tradingSymbol,
                  quantity: trade.quantity,
                  entryPrice: trade.entryPrice,
                  exitPrice: currentPrice,
                  target: trade.takeProfit,
                  profit: pnl,
                  profitPercent: pnlPercent
                });
              }
            }
          }
        }
      }
      
      if (orderUpdate.status === 'REJECTED') {
        trade.errorMessage = orderUpdate.status_message;
      }
      
      await trade.save();
      
      if (orderUpdate.status === 'COMPLETE' || orderUpdate.status === 'CANCELLED' || orderUpdate.status === 'REJECTED') {
        this.pendingOrders.delete(orderUpdate.order_id);
      }
      
    } catch (error) {
      logger.error('Error updating order status:', error);
    }
  }

  /**
   * Place bracket order (with SL and target)
   */
  async placeBracketOrder() {
    throw unsupportedMutation();
  }

  /**
   * Exit position
   */
  async exitPosition(tradingSymbol, exchange, quantity, transactionType) {
    try {
      const orderParams = {
        tradingsymbol: tradingSymbol,
        exchange: exchange,
        transaction_type: transactionType === 'BUY' ? 'SELL' : 'BUY',
        quantity: quantity,
        order_type: 'MARKET',
        product: 'CNC'
      };
      
      return await this.placeOrder(orderParams);
      
    } catch (error) {
      logger.error('Error exiting position:', error);
      throw error;
    }
  }

  /**
   * Get pending orders
   */
  getPendingOrders() {
    return Array.from(this.pendingOrders.keys());
  }
}

module.exports = new OrderService();
