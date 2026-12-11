/**
 * @name Hotel Room Booking System
 * @author Md. Samiur Rahman (Mukul)
 * @description Hotel Room Booking and Management System Software ~ Developed By Md. Samiur Rahman (Mukul)
 * @copyright ©2023 ― Md. Samiur Rahman (Mukul). All rights reserved.
 * @version v0.0.1
 *
 */

const mongoose = require('mongoose');
const logger = require('../middleware/winston.logger');
const { isDemoMode, applyDemoEnvDefaults } = require('../demo/demo.config');
const { getDemoStore } = require('../demo/seed-data');

const connectionString = process.env.MONGO_URI;
mongoose.set('strictQuery', false);

const connectDatabase = async () => {
  if (isDemoMode()) {
    applyDemoEnvDefaults();
    const store = getDemoStore();
    logger.info(
      `Running in IN-MEMORY DEMO MODE (${store.collections.rooms.length} demo rooms, ${store.collections.users.length} demo users seeded; guest: user@demo.com / Demo@123, staff: staff@demo.com / Demo@123, admin: admin@demo.com / Demo@123)`
    );
    return;
  }

  try {
    await mongoose
      .connect(connectionString, {
        useNewUrlParser: true,
        useUnifiedTopology: true
        // useCreateIndex: true, // for mongoose 6.x
        // useFindAndModify: false, // for mongoose 6.x
      })
      .then(() => {
        logger.info('Connection establish to MongoDB database successful!');
      })
      .catch((error) => {
        logger.error('Error connecting to MongoDB: ', error);
      });
  } catch (error) {
    logger.error('Database connection error: ', error);
  }
};

module.exports = connectDatabase;
