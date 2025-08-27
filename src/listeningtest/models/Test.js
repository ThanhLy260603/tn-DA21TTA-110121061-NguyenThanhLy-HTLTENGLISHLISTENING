const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const TestSchema = new Schema({
  title: {
    type: String,
    required: [true, 'Test title is required'],
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  passages: [{
    passageId: {
      type: Schema.Types.ObjectId,
      ref: 'ListeningPassage',
      required: true
    },
    questions: [{
      type: Schema.Types.ObjectId,
      ref: 'Question'
    }]
  }],
  timeLimit: {
    type: Number, // Time limit in minutes
    required: [true, 'Time limit is required'],
    min: [1, 'Time limit must be at least 1 minute']
  },
  totalScore: {
    type: Number,
    required: [true, 'Total score is required'],
    min: [1, 'Total score must be at least 1']
  },
  tags: [{
    type: String,
    trim: true
  }],
  isPublished: {
    type: Boolean,
    default: false
  },
  createdBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Creator reference is required']
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Virtual property to get total number of questions
TestSchema.virtual('questionCount').get(function() {
  return this.passages.reduce((total, passage) => total + passage.questions.length, 0);
});

// Virtual property to get total audio duration
TestSchema.virtual('totalDuration').get(function() {
  // This requires populating the passages with ListeningPassage documents
  if (!this.populated('passages.passageId')) {
    return null; // Cannot calculate if passages are not populated
  }
  
  return this.passages.reduce((total, passage) => {
    return total + (passage.passageId.duration || 0);
  }, 0);
});

// Pre-save validation to ensure test has at least one passage with questions
TestSchema.pre('save', function(next) {
  // Update the updatedAt field
  this.updatedAt = Date.now();
  
  if (!this.passages || this.passages.length === 0) {
    return next(new Error('Test must contain at least one passage'));
  }

  // Check if each passage has at least one question
  const invalidPassage = this.passages.find(passage => 
    !passage.questions || passage.questions.length === 0
  );
  
  if (invalidPassage) {
    return next(new Error('Each passage must have at least one question'));
  }

  next();
});

// Method to calculate total score from questions
TestSchema.methods.calculateTotalScore = async function() {
  let totalScore = 0;
  
  for (const passage of this.passages) {
    const questions = await mongoose.model('Question').find({
      _id: { $in: passage.questions }
    });
    
    totalScore += questions.reduce((sum, q) => sum + q.score, 0);
  }
  
  return totalScore;
};

// Make virtuals appear in JSON and Object outputs
TestSchema.set('toJSON', { virtuals: true });
TestSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Test', TestSchema);