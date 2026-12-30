'use strict';
const config = require('./config');
const { createStore } = require('./store');
const { seedDemo } = require('./seed');
const { createApp } = require('./app');
const store = createStore();
seedDemo(store);
createApp(store).listen(config.port, () => {
  console.log(`Home Care Visit Scheduler API listening on http://localhost:${config.port}`);
  console.log('Demo login: coordinator@example.org / demo-password-123 (synthetic data only)');
});
