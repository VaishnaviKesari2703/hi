const express = require('express');
const router = express.Router();
const { getAnalytics } = require('../services/analyticsService');
const Entry = require('../models/Entry');

// Get mood analytics
router.get('/analytics', async (req, res) => {
  try {
    const userId = req.user.id; // Assuming auth middleware sets req.user
    const analytics = await getAnalytics(userId);
    res.json(analytics);
  } catch (error) {
    console.error('Error in /analytics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Save new journal entry
router.post('/entries', async (req, res) => {
  try {
    const { text, mood, energy, sentiment } = req.body;
    const userId = req.user.id; // Assuming auth middleware sets req.user

    const entry = new Entry({
      userId,
      text,
      mood,
      energy,
      sentiment,
      createdAt: new Date()
    });

    await entry.save();
    
    // Return updated analytics after saving
    const analytics = await getAnalytics(userId);
    res.json({ entry, analytics });
  } catch (error) {
    console.error('Error in POST /entries:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get recent entries
router.get('/entries', async (req, res) => {
  try {
    const userId = req.user.id;
    const limit = parseInt(req.query.limit) || 10;
    const entries = await Entry.find({ userId })
      .sort({ createdAt: -1 })
      .limit(limit);
    res.json(entries);
  } catch (error) {
    console.error('Error in GET /entries:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;