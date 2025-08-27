const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const UserAttemptSchema = new Schema({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User reference is required']
  },
  testId: {
    type: Schema.Types.ObjectId,
    ref: 'Test',
    required: [true, 'Test reference is required']
  },
  startTime: {
    type: Date,
    required: [true, 'Start time is required'],
    default: Date.now
  },
  endTime: {
    type: Date
  },
  totalTime: {
    type: Number, // in seconds
    default: 0
  },
  score: {
    type: Number,
    default: 0
  },
  maxScore: {
    type: Number,
    required: [true, 'Maximum possible score is required']
  },
  answers: [{
    questionId: {
      type: Schema.Types.ObjectId,
      ref: 'Question',
      required: [true, 'Question reference is required']
    },
    userAnswer: {
      type: Schema.Types.Mixed,
      default: null
    },
    isCorrect: {
      type: Boolean,
      default: false
    },
    score: {
      type: Number,
      default: 0
    }
  }],
  status: {
    type: String,
    enum: ['in_progress', 'completed', 'expired'],
    default: 'in_progress'
  },
  
  // IELTS score information
  ieltsScore: {
    type: Number,
    default: 0
  },
  
  ieltsDescription: {
    description: String,
    color: String,
    bgColor: String
  },
  completedAt: {
    type: Date
  }
}, {
  timestamps: true
});

// Virtual property to calculate completion percentage
UserAttemptSchema.virtual('completionPercentage').get(function() {
  if (this.maxScore === 0) return 0;
  return (this.score / this.maxScore) * 100;
});

// Virtual to count answered questions
UserAttemptSchema.virtual('answeredCount').get(function() {
  return this.answers.filter(answer => answer.userAnswer !== null).length;
});

// Virtual to calculate progress percentage
UserAttemptSchema.virtual('progressPercentage').get(function() {
  if (this.answers.length === 0) return 0;
  return (this.answeredCount / this.answers.length) * 100;
});

// Method to calculate the total score
UserAttemptSchema.methods.calculateScore = async function() {
  if (!this.answers || this.answers.length === 0) {
    return 0;
  }
  
  let totalScore = 0;
  
  // Get all questions in this attempt
  const questionIds = this.answers.map(answer => answer.questionId);
  const questions = await mongoose.model('Question').find({
    _id: { $in: questionIds }
  });
  
  // Check each answer against the question's correct answer
  for (const answer of this.answers) {
    const question = questions.find(q => q._id.toString() === answer.questionId.toString());
    
    if (question && answer.userAnswer) {
      // Use the question's method to check if the answer is correct
      const isCorrect = question.checkAnswer(answer.userAnswer);
      
      // Update the answer with correctness and score
      answer.isCorrect = isCorrect;
      answer.score = isCorrect ? question.score : 0;
      
      // Add to total score
      totalScore += answer.score;
    }
  }
  
  return totalScore;
};

// Method to finalize the attempt
UserAttemptSchema.methods.finalize = async function() {
  if (this.status === 'completed') {
    return this; // Already completed
  }
  
  // Set end time if not already set
  if (!this.endTime) {
    this.endTime = new Date();
  }
  
  // Calculate total time spent (in seconds)
  this.totalTime = Math.round((this.endTime - this.startTime) / 1000);
  
  // Calculate score
  this.score = await this.calculateScore();
  
  // Update status and completion time
  this.status = 'completed';
  this.completedAt = this.endTime;
  
  return this;
};

// Make virtuals appear in JSON and Object outputs
UserAttemptSchema.set('toJSON', { virtuals: true });
UserAttemptSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('UserAttempt', UserAttemptSchema);