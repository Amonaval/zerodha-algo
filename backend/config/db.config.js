const mongoose = require('mongoose');
// Set before models are imported; missing database must not queue writes.
mongoose.set('bufferCommands', false);
const logger = require('../utils/logger');
const { isDemoModeDb, isDemoMode } = require('./kite.config');

const connectDB = async () => {
  if (isDemoModeDb() || isDemoMode()) {
    logger.info('📦 Running in DEMO MODE - Using in-memory storage (MongoDB not required)');
    return;
  }

  try {
    const mongoURI = process.env.MONGODB_URI;
    if (!mongoURI) { logger.info('MongoDB not configured; database-dependent functions unavailable. File-backed profiles remain available.'); return; }

    await mongoose.connect(mongoURI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000, // fail fast — don't hang for 30s
    });

    logger.info(`MongoDB connected: ${mongoose.connection.host}`);

    mongoose.connection.on('error', (err) => {
      logger.error('MongoDB connection error:', require('../utils/safe-error')(err));
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('MongoDB disconnected');
    });

  } catch (error) {
    logger.error('MongoDB connection failed:', require('../utils/safe-error')(error));
    logger.warn('Continuing without MongoDB; database-dependent operations must report unavailable.');
    // Don't process.exit — allow the server to run in degraded/demo mode
  }
};

module.exports = connectDB;
