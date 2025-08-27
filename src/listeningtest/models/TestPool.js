const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const TestPoolSchema = new Schema({
  name: {
    type: String,
    required: [true, 'Pool name is required'],
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  // Tests that are explicitly added to this pool
  tests: [{
    type: Schema.Types.ObjectId,
    ref: 'Test'
  }],
  // Criteria for automatically including tests
  criteria: {
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard']
    },
    questionTypes: [{
      type: String,
      enum: ['multiple_choice', 'sentence_completion', 'matching', 'form_completion']
    }],
    tags: [{
      type: String,
      trim: true
    }],
    minScore: {
      type: Number,
      min: 0
    },
    maxScore: {
      type: Number,
      min: 0
    }
  },
  isActive: {
    type: Boolean,
    default: true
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

// Pre-save hook to update timestamps
TestPoolSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Static method to find a random test from a pool
TestPoolSchema.statics.getRandomTest = async function(poolId) {
  const pool = await this.findById(poolId).populate('tests');
  
  if (!pool || !pool.isActive) {
    throw new Error('Test pool not found or inactive');
  }
  
  let eligibleTests = [];
  
  // First, include directly assigned tests
  if (pool.tests && pool.tests.length > 0) {
    eligibleTests = [...pool.tests];
  }
  
  // Then, if criteria are defined, find additional matching tests
  if (pool.criteria && Object.keys(pool.criteria).some(key => pool.criteria[key])) {
    const dynamicTests = await this.findTestsByCriteria(pool.criteria);
    
    // Add dynamic tests, avoiding duplicates
    const existingIds = new Set(eligibleTests.map(test => test._id.toString()));
    dynamicTests.forEach(test => {
      if (!existingIds.has(test._id.toString())) {
        eligibleTests.push(test);
      }
    });
  }
  
  if (eligibleTests.length === 0) {
    throw new Error('No eligible tests found in this pool');
  }
  
  // Select a random test from the eligible tests
  const randomIndex = Math.floor(Math.random() * eligibleTests.length);
  return eligibleTests[randomIndex];
};

// Static method to find tests matching criteria
TestPoolSchema.statics.findTestsByCriteria = async function(criteria) {
  const query = {};
  
  // Add criteria to query
  if (criteria.difficulty) {
    query.difficulty = criteria.difficulty;
  }
  
  if (criteria.minScore !== undefined) {
    query.totalScore = { $gte: criteria.minScore };
  }
  
  if (criteria.maxScore !== undefined) {
    query.totalScore = { ...query.totalScore, $lte: criteria.maxScore };
  }
  
  if (criteria.tags && criteria.tags.length > 0) {
    query.tags = { $in: criteria.tags };
  }
  
  // For question types, we need to find tests that include questions of the specified types
  let tests = await mongoose.model('Test').find(query).populate('passages.questions');
  
  // Filter by question types if specified
  if (criteria.questionTypes && criteria.questionTypes.length > 0) {
    tests = tests.filter(test => {
      // Check if test has at least one question of the specified types
      return test.passages.some(passage => {
        return passage.questions.some(question => {
          return criteria.questionTypes.includes(question.questionType);
        });
      });
    });
  }
  
  return tests;
};

// Make virtuals appear in JSON and Object outputs
TestPoolSchema.set('toJSON', { virtuals: true });
TestPoolSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('TestPool', TestPoolSchema);