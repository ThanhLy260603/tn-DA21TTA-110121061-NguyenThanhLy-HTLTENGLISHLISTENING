const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const QuestionSchema = new Schema({
  passageId: {
    type: Schema.Types.ObjectId,
    ref: 'Passage',
    required: [true, 'Listening passage reference is required']
  },
  questionTitle: {
    type: String,
    required: false
  },
  questionType: {
    type: String,
    enum: ['multiple_choice', 'multiple_answer', 'sentence_completion', 'matching', 'form_completion', 'map_plan_labeling'],
    required: [true, 'Question type is required']
  },
  questionText: {
    type: String,
    required: [true, 'Question text is required'],
    trim: true
  },
  questionImage: {
    type: String,
    required: false,
    trim: true
  },
  // For multiple choice questions
  options: {
    type: [String],
    validate: {
      validator: function(v) {
        return this.questionType !== 'multiple_choice' || (v && v.length >= 2);
      },
      message: 'Multiple choice questions must have at least two options'
    }
  },
  // For sentence completion questions
  acceptableAnswers: {
    type: [String],
    validate: {
      validator: function(v) {
        return this.questionType !== 'sentence_completion' || (v && v.length >= 1);
      },
      message: 'Sentence completion questions must have at least one acceptable answer'
    }
  },
  // For matching questions
  matchingItems: {
    type: {
      itemsA: [String],
      itemsB: [String],
      matchingType: {
        type: String,
        enum: ['oneToOne', 'oneToMany', 'manyToOne'],
        default: 'oneToOne'
      },
      columnALabel: String,
      columnBLabel: String
    },
    validate: [
      function(v) {
        if (this.questionType !== 'matching') return true;
        return v && v.itemsA && v.itemsA.length > 0 && v.itemsB && v.itemsB.length > 0;
      },
      'Matching questions must have items in both columns'
    ]
  },
  // For form/table completion questions
  formFields: {
    type: [{
      fieldId: String,
      label: String,
      type: {
        type: String,
        enum: ['text', 'number', 'select'],
        default: 'text'
      },
      wordLimit: {
        type: Number,
        default: 1,
        min: 1,
        max: 10
      },
      caseSensitive: {
        type: Boolean,
        default: false
      },
      acceptableAnswers: {
        type: [String],
        default: []
      },
      options: [String] // For select fields
    }],
    validate: {
      validator: function(v) {
        return this.questionType !== 'form_completion' || (v && v.length >= 1);
      },
      message: 'Form completion questions must have at least one field'
    }
  },
  // For map & plan labeling questions
  labelFields: {
    type: [{
      fieldId: String,
      label: String,
      position: {
        x: Number,
        y: Number
      },
      wordLimit: {
        type: Number,
        default: 1,
        min: 1,
        max: 10
      },
      caseSensitive: {
        type: Boolean,
        default: false
      },
      acceptableAnswers: {
        type: [String],
        default: []
      }
    }],
    validate: {
      validator: function(v) {
        return this.questionType !== 'map_plan_labeling' || (v && v.length >= 1);
      },
      message: 'Map & Plan Labeling questions must have at least one label field'
    }
  },
  // For sentence completion case sensitivity
  caseSensitive: {
    type: Boolean,
    default: false
  },
  // For matching question option shuffling
  shuffleOptions: {
    type: Boolean,
    default: true
  },
  correctAnswer: {
    type: Schema.Types.Mixed,
    required: function() {
      return this.questionType !== 'matching' || (this.questionType === 'matching' && this.matches);
    },
    validate: {
      validator: function(value) {
        if (this.questionType === 'matching') {
          return this.matches && Object.keys(this.matches).length > 0;
        }
        return value != null && value !== '';
      },
      message: 'Correct answer is required'
    }
  },
  score: {
    type: Number,
    required: [true, 'Question score is required'],
    min: [0, 'Score cannot be negative']
  },
  order: {
    type: Number,
    required: [true, 'Question order is required'],
    min: 1
  },
  explanation: {
    type: String,
    trim: true
  },
  // Trường correctAnswers cho multiple_answer
  correctAnswers: {
    type: [Number],
    default: []
  },
  unusedItems: {
    type: [Number],
    default: []
  },
  // Matching-specific fields
  itemsA: [{
    type: String,
    required: function() { return this.questionType === 'matching'; }
  }],
  itemsB: [{
    type: String,
    required: function() { return this.questionType === 'matching'; }
  }],
  matches: {
    type: Map,
    of: Number,
    required: function() { return this.questionType === 'matching'; }
  },
  columnALabel: {
    type: String,
    default: 'Column A'
  },
  columnBLabel: {
    type: String,
    default: 'Column B'
  },
  matchingType: {
    type: String,
    enum: {
      values: ['oneToOne', 'oneToMany', 'manyToOne'],
      message: '{VALUE} is not a valid matching type'
    },
    default: 'oneToOne'
  },
  // Có thể giữ lại position nếu cần backward compatibility
  position: {
    type: Number,
    min: 1
  }
}, {
  timestamps: true
});

// Pre-save hook to validate question based on type
QuestionSchema.pre('save', function(next) {
  const question = this;
  
  // Specific validations based on question type
  switch(question.questionType) {
    case 'multiple_choice':
      if (!question.options || question.options.length < 2) {
        return next(new Error('Multiple choice questions must have at least two options'));
      }
      
      // SỬA: Kiểm tra correctAnswer là số nguyên và nằm trong phạm vi hợp lệ
      if (typeof question.correctAnswer !== 'number' || 
          !Number.isInteger(question.correctAnswer) || 
          question.correctAnswer < 0 || 
          question.correctAnswer >= question.options.length) {
        return next(new Error('Correct answer must be a valid index of the options array'));
      }
      break;
    
    case 'sentence_completion':
      if (!question.acceptableAnswers || question.acceptableAnswers.length < 1) {
        return next(new Error('Sentence completion questions must have at least one acceptable answer'));
      }
      
      // SỬA: Đảm bảo correctAnswer là chuỗi và nằm trong acceptableAnswers
      if (typeof question.correctAnswer !== 'string' || 
          !question.acceptableAnswers.includes(question.correctAnswer)) {
        // Nếu không hợp lệ, gán correctAnswer là phần tử đầu tiên của acceptableAnswers
        question.correctAnswer = question.acceptableAnswers[0];
      }
      break;
    
    case 'matching':
      if (!question.matchingItems || 
          !question.matchingItems.itemsA || 
          !question.matchingItems.itemsB ||
          question.matchingItems.itemsA.length < 1 ||
          question.matchingItems.itemsB.length < 1) {
        return next(new Error('Matching questions must have items in both columns'));
      }
      
      if (typeof question.correctAnswer !== 'object') {
        return next(new Error('Matching questions must have a correctAnswer object'));
      }
      
      // Đối với manyOptions, chúng ta cho phép một số mục không có match
      if (question.matchingItems.matchingType === 'manyOptions' && question.unusedItems) {
        // Kiểm tra các mục có match
        const itemsACount = question.matchingItems.itemsA.length;
        const correctAnswerKeys = Object.keys(question.correctAnswer).map(Number);
        
        // Đảm bảo tất cả các mục không nằm trong unusedItems đều có match
        for (let i = 0; i < itemsACount; i++) {
          if (!question.unusedItems.includes(i) && !correctAnswerKeys.includes(i)) {
            return next(new Error('Matching questions must have a correct match for each used item'));
          }
        }
        
        // Kiểm tra tính hợp lệ của các giá trị match
        for (const [key, value] of Object.entries(question.correctAnswer)) {
          const keyIndex = parseInt(key);
          const valueIndex = parseInt(value);
          
          if (isNaN(keyIndex) || keyIndex < 0 || keyIndex >= question.matchingItems.itemsA.length) {
            return next(new Error('Matching answers contain invalid key indices'));
          }
          
          if (isNaN(valueIndex) || valueIndex < 0 || valueIndex >= question.matchingItems.itemsB.length) {
            return next(new Error('Matching answers contain invalid indices'));
          }
        }
      } else {
        // Đối với oneToOne và multipleMatches, mỗi mục trong itemsA phải có một match
        const itemsACount = question.matchingItems.itemsA.length;
        const correctAnswerKeys = Object.keys(question.correctAnswer).map(Number);
        
        for (let i = 0; i < itemsACount; i++) {
          if (!correctAnswerKeys.includes(i)) {
            return next(new Error('Matching questions must have a correct match for each item'));
          }
          
          const answer = question.correctAnswer[i];
          if (question.matchingItems.matchingType === 'multipleMatches') {
            // Đối với multipleMatches, answer phải là một mảng
            if (!Array.isArray(answer)) {
              return next(new Error('Multiple matches answers must be arrays'));
            }
            
            // Kiểm tra các chỉ số trong mảng answer
            for (const idx of answer) {
              if (idx < 0 || idx >= question.matchingItems.itemsB.length) {
                return next(new Error('Matching answers contain invalid indices'));
              }
            }
          } else {
            // Đối với oneToOne, answer phải là một số
            if (typeof answer !== 'number') {
              return next(new Error('Matching answers must be numbers'));
            }
            
            // Kiểm tra chỉ số answer
            if (answer < 0 || answer >= question.matchingItems.itemsB.length) {
              return next(new Error('Matching answers contain invalid indices'));
            }
          }
        }
      }
      break;
    
    case 'form_completion':
      if (!question.formFields || question.formFields.length < 1) {
        return next(new Error('Form completion questions must have at least one field'));
      }
      
      if (typeof question.correctAnswer !== 'object') {
        return next(new Error('Form completion questions must have an object of field answers'));
      }
      
      // Kiểm tra tính hợp lệ
      const fieldIds = question.formFields.map(field => field.fieldId);
      const hasValidAnswers = Object.keys(question.correctAnswer).some(key => 
        fieldIds.includes(key) && question.correctAnswer[key] !== undefined
      );
      
      if (!hasValidAnswers) {
        return next(new Error('Form completion questions must have at least one valid field answer'));
      }
      break;
    
    case 'map_plan_labeling':
      if (!question.labelFields || question.labelFields.length < 1) {
        return next(new Error('Map & Plan Labeling questions must have at least one label field'));
      }
      
      if (typeof question.correctAnswer !== 'object') {
        return next(new Error('Map & Plan Labeling questions must have an object of field answers'));
      }
      
      // Kiểm tra tính hợp lệ của label fields
      const labelFieldIds = question.labelFields.map(field => field.fieldId);
      const hasValidLabelAnswers = Object.keys(question.correctAnswer).some(key => 
        labelFieldIds.includes(key) && question.correctAnswer[key] !== undefined
      );
      
      if (!hasValidLabelAnswers) {
        return next(new Error('Map & Plan Labeling questions must have at least one valid field answer'));
      }
      break;
  }
  
  next();
});

QuestionSchema.methods.checkAnswer = function(userAnswer) {
  try {
    switch (this.questionType) {
      case 'multiple_choice':
        // For multiple_choice, check if user's answer matches the correct option index
        // FIXED: changed 'v' to 'userAnswer' and fixed comparison logic
        return typeof userAnswer === 'number' && 
               Number.isInteger(userAnswer) && 
               userAnswer >= 0 && 
               userAnswer < (this.options ? this.options.length : 0) &&
               userAnswer === this.correctAnswer;
      
      case 'multiple_answer':
        // For multiple_answer, check if user's answers match all correct answers
        if (!Array.isArray(userAnswer) || !Array.isArray(this.correctAnswers)) {
          return false;
        }
        
        // Sort both arrays and compare
        const sortedUserAnswers = [...userAnswer].sort((a, b) => a - b);
        const sortedCorrectAnswers = [...this.correctAnswers].sort((a, b) => a - b);
        
        return sortedUserAnswers.length === sortedCorrectAnswers.length &&
               sortedUserAnswers.every((answer, index) => answer === sortedCorrectAnswers[index]);
      
      case 'sentence_completion':
        // For sentence completion, check if user's answer matches any acceptable answer
        if (typeof userAnswer !== 'string') {
          return false;
        }
        
        const userAnswerProcessed = this.caseSensitive 
          ? userAnswer.trim() 
          : userAnswer.toLowerCase().trim();
          
        return this.acceptableAnswers.some(answer => {
          const correctAnswerProcessed = this.caseSensitive 
            ? answer.trim() 
            : answer.toLowerCase().trim();
          return correctAnswerProcessed === userAnswerProcessed;
        });
      
      case 'matching':
        // userAnswer should be an object of itemA index -> itemB index
        if (typeof userAnswer !== 'object') return false;
        
        // Convert array format to object for easier comparison
        const correctMatchesObj = {};
        this.correctAnswer.forEach(([key, value]) => {
          correctMatchesObj[key] = value;
        });
        
        let allMatched = true;
        
        for (const itemAIndex in correctMatchesObj) {
          if (userAnswer[itemAIndex] === undefined || 
              parseInt(userAnswer[itemAIndex]) !== parseInt(correctMatchesObj[itemAIndex])) {
            allMatched = false;
            break;
          }
        }
        
        return allMatched;
      
      case 'form_completion':
        // For form completion, check each field
        if (typeof userAnswer !== 'object') return false;
        
        let allFieldsCorrect = true;
        
        // Kiểm tra từng field
        for (const field of this.formFields) {
          const fieldId = field.fieldId;
          const userValue = userAnswer[fieldId];
          
          // Skip if user didn't provide an answer for this field
          if (userValue === undefined || userValue === null || userValue.trim() === '') {
            allFieldsCorrect = false;
            break;
          }
          
          // Kiểm tra xem đáp án của user có nằm trong acceptableAnswers không
          const userValueProcessed = field.caseSensitive 
            ? userValue.trim() 
            : userValue.toLowerCase().trim();
          
          const isCorrect = field.acceptableAnswers.some(acceptableAnswer => {
            const acceptableProcessed = field.caseSensitive 
              ? acceptableAnswer.trim() 
              : acceptableAnswer.toLowerCase().trim();
            return acceptableProcessed === userValueProcessed;
          });
          
          if (!isCorrect) {
            allFieldsCorrect = false;
            break;
          }
        }
        
        return allFieldsCorrect;
      
      case 'map_plan_labeling':
        // For map & plan labeling, check each label field
        if (typeof userAnswer !== 'object') return false;
        
        let allLabelsCorrect = true;
        
        // Kiểm tra từng label field
        for (const field of this.labelFields) {
          const fieldId = field.fieldId;
          const userValue = userAnswer[fieldId];
          
          // Skip if user didn't provide an answer for this field
          if (userValue === undefined || userValue === null || userValue.trim() === '') {
            allLabelsCorrect = false;
            break;
          }
          
          // Kiểm tra xem đáp án của user có nằm trong acceptableAnswers không
          const userValueProcessed = field.caseSensitive 
            ? userValue.trim() 
            : userValue.toLowerCase().trim();
          
          const isCorrect = field.acceptableAnswers.some(acceptableAnswer => {
            const acceptableProcessed = field.caseSensitive 
              ? acceptableAnswer.trim() 
              : acceptableAnswer.toLowerCase().trim();
            return acceptableProcessed === userValueProcessed;
          });
          
          if (!isCorrect) {
            allLabelsCorrect = false;
            break;
          }
        }
        
        return allLabelsCorrect;
      
      default:
        return false;
    }
  } catch (error) {
    console.error('Error checking answer:', error);
    return false;
  }
};

module.exports = mongoose.model('Question', QuestionSchema);