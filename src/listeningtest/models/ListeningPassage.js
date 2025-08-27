const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const ListeningPassageSchema = new Schema({
  title: {
    type: String,
    required: [true, 'Title is required'],
    trim: true
  },
  audioUrl: {
    type: String,
    required: [true, 'Audio file URL is required']
  },
  timeLimit: {
    type: Number, // in minutes
    required: [true, 'Time limit for test is required']
  },
  createdBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Creator reference is required']
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('ListeningPassage', ListeningPassageSchema);
