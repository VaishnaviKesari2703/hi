const Entry = require('../models/Entry');
const moment = require('moment');

// Calculate burnout risk based on mood patterns
function calculateBurnoutRisk(entries) {
  if (!entries.length) return { risk: 'Unknown', score: 0 };

  const recentEntries = entries.slice(0, 14); // Last 2 weeks
  
  // Factors that contribute to burnout risk:
  // 1. Declining mood trend
  // 2. Low energy levels
  // 3. High mood volatility
  // 4. Consecutive days of low mood

  // Calculate mood trend
  const moodTrend = recentEntries.reduce((acc, entry, idx) => {
    if (idx === 0) return 0;
    return acc + (entry.mood - recentEntries[idx - 1].mood);
  }, 0) / recentEntries.length;

  // Calculate average energy
  const avgEnergy = recentEntries.reduce((sum, entry) => sum + entry.energy, 0) / recentEntries.length;

  // Calculate mood volatility
  const moodVolatility = recentEntries.reduce((acc, entry, idx) => {
    if (idx === 0) return 0;
    return acc + Math.abs(entry.mood - recentEntries[idx - 1].mood);
  }, 0) / recentEntries.length;

  // Count consecutive days of low mood (mood < 5)
  let maxLowMoodStreak = 0;
  let currentStreak = 0;
  recentEntries.forEach(entry => {
    if (entry.mood < 5) {
      currentStreak++;
      maxLowMoodStreak = Math.max(maxLowMoodStreak, currentStreak);
    } else {
      currentStreak = 0;
    }
  });

  // Calculate risk score (0-100)
  let riskScore = 0;
  riskScore += moodTrend < 0 ? Math.min(30, Math.abs(moodTrend) * 20) : 0; // Up to 30 points for negative trend
  riskScore += avgEnergy < 5 ? Math.min(25, (5 - avgEnergy) * 10) : 0; // Up to 25 points for low energy
  riskScore += Math.min(25, moodVolatility * 10); // Up to 25 points for high volatility
  riskScore += Math.min(20, maxLowMoodStreak * 5); // Up to 20 points for consecutive low mood days

  // Determine risk level
  let risk;
  if (riskScore < 30) risk = 'Low';
  else if (riskScore < 60) risk = 'Moderate';
  else if (riskScore < 80) risk = 'High';
  else risk = 'Severe';

  return { risk, score: riskScore };
}

async function getAnalytics(userId) {
  try {
    // Get all entries from the last 30 days
    const thirtyDaysAgo = moment().subtract(30, 'days').toDate();
    const entries = await Entry.find({
      userId,
      createdAt: { $gte: thirtyDaysAgo }
    }).sort({ createdAt: -1 });

    if (!entries.length) {
      return {
        currentMood: null,
        weeklyAvg: null,
        burnoutRisk: { risk: 'Unknown', score: 0 },
        moodChange: { today: 0, weekly: 0 }
      };
    }

    // Current mood (average of mood and energy from most recent entry)
    const currentMood = +(((entries[0].mood + entries[0].energy) / 2).toFixed(1));

    // Calculate weekly average using the per-entry average of mood and energy
    const lastWeekEntries = entries.filter(e => 
      moment(e.createdAt).isAfter(moment().subtract(7, 'days'))
    );
    const weeklyAvg = (function () {
      if (lastWeekEntries.length === 0) {
        // fallback to most recent entry's averaged value
        return +(((entries[0].mood + entries[0].energy) / 2).toFixed(1));
      }
      const sum = lastWeekEntries.reduce((acc, e) => acc + ((e.mood + (e.energy || e.mood)) / 2), 0);
      return +(sum / lastWeekEntries.length).toFixed(1);
    })();

    // Calculate mood changes
    const yesterdayEntry = entries.find(e => 
      moment(e.createdAt).isSame(moment().subtract(1, 'day'), 'day')
    );
    const lastWeekSameDay = entries.find(e => 
      moment(e.createdAt).isSame(moment().subtract(7, 'days'), 'day')
    );

    // Helper to compute per-entry average (mood + energy) / 2
    const entryAvg = (e) => +(((e.mood || 0) + (e.energy != null ? e.energy : e.mood || 0)) / 2).toFixed(1);

    const moodChange = {
      today: yesterdayEntry ? +(currentMood - entryAvg(yesterdayEntry)).toFixed(1) : 0,
      weekly: lastWeekSameDay ? +(weeklyAvg - entryAvg(lastWeekSameDay)).toFixed(1) : 0
    };

    // Calculate burnout risk
    const burnoutRisk = calculateBurnoutRisk(entries);

    return {
      currentMood,
      weeklyAvg: +weeklyAvg.toFixed(1),
      burnoutRisk,
      moodChange
    };
  } catch (error) {
    console.error('Error in getAnalytics:', error);
    throw error;
  }
}

module.exports = {
  getAnalytics
};