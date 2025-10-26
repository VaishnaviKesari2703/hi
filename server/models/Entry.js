const mongoose = require('mongoose');

const entrySchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true,
    index: true
  },
  text: {
    type: String,
    required: true
  },
  mood: {
    type: Number,
    required: true,
    min: 1,
    max: 10
  },
  energy: {
    type: Number,
    required: true,
    min: 1,
    max: 10
  },
  sentiment: {
    score: Number,
    magnitude: Number
  },
  createdAt: {
    type: Date,
    default: Date.now,
    index: true
  }
});

// Index for querying recent entries efficiently
entrySchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Entry', entrySchema);