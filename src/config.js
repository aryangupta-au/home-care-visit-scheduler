'use strict';
module.exports = {
  port: Number(process.env.PORT || 4173),
  // Operational rules (minutes). Kept in one place so coordinators can tune them.
  lateThresholdMins: 15,        // check-in later than this after start = late
  missedGraceMins: 30,          // no check-in this long after scheduled end = missed
  earlyCheckInMins: 60,         // earliest permitted check-in before start
  averageTravelSpeedKmh: 40,    // suburban Melbourne planning assumption
  travelBufferMins: 10,         // parking / entry buffer added to every trip
  tokenTtlMs: 8 * 60 * 60 * 1000,
  // Synthetic hourly rates in cents, for invoicing-ready summaries only.
  serviceRatesCentsPerHour: {
    personal_care: 6500, domestic_assistance: 5800, nursing: 11500,
    allied_health: 14500, social_support: 5600, meal_preparation: 5600,
    transport: 6200, respite: 6800,
  },
};
