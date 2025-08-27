const User = require('../models/User');
const ListeningPassage = require('../models/ListeningPassage');
const Question = require('../models/Question');
const Test = require('../models/Test');
const TestPool = require('../models/TestPool');
const UserAttempt = require('../models/UserAttempt');
const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs').promises;
const multer = require('multer');


// Admin dashboard
exports.getDashboard = async (req, res) => {
  try {
    const userCount = await User.countDocuments({ role: 'user' });
    const passageCount = await ListeningPassage.countDocuments();
    const testCount = await Test.countDocuments();
    const attemptCount = await UserAttempt.countDocuments({ status: 'completed' });

    const recentAttempts = await UserAttempt.find({ status: 'completed' })
      .sort({ completedAt: -1 })
      .limit(10)
      .populate('userId', 'username fullName')
      .populate('testId', 'title');
    
    // Get recent user tests for dashboard display
    const recentUserTests = await UserAttempt.find({ status: 'completed' })
      .sort({ completedAt: -1 })
      .limit(8)
      .populate({
        path: 'userId',
        select: 'username'
      })
      .populate({
        path: 'testId',
        select: 'title'
      });

    // Transform data for dashboard display with safety checks
    const transformedRecentTests = recentUserTests
      .filter(attempt => attempt.userId) // Only filter userId, handle missing testId gracefully
      .map(attempt => ({
        username: attempt.userId.username || 'Unknown User',
        testTitle: attempt.testId ? attempt.testId.title : 'Deleted Test',
        score: attempt.score || 0,
        totalQuestions: attempt.maxScore || 1, // Using maxScore as total questions equivalent
        attemptDate: attempt.completedAt || attempt.endTime || new Date()
      }));



    res.render('admin/dashboard', {
      title: 'Admin Dashboard',
      stats: {
        userCount,
        passages: passageCount,
        activeTests: testCount,
        attemptCount
      },
      recentAttempts,
      recentUserTests: transformedRecentTests
    });
  } catch (error) {
    console.error('Admin dashboard error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to load admin dashboard: ' + error.message
    });
  }
};

// ===== LISTENING PASSAGES MANAGEMENT =====
// Get all listening passages
exports.getPassages = async (req, res) => {
  try {
    // Lấy tham số từ query string
    const search = req.query.search || '';
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const sort = req.query.sort || 'createdAt_desc';
    const status = req.query.status || 'all';
    const skip = (page - 1) * limit;

    let query = {};
    
    // Search filter
    if (search) {
      query.title = { $regex: search, $options: 'i' };
    }
    
    // Status filter
    if (status === 'active') {
      query.isActive = true;
    } else if (status === 'inactive') {
      query.isActive = false;
    }
    
    // Sort configuration
    let sortConfig = {};
    const [sortField, sortDirection] = sort.split('_');
    sortConfig[sortField] = sortDirection === 'desc' ? -1 : 1;

    const total = await ListeningPassage.countDocuments(query);
    
    const passages = await ListeningPassage.find(query)
      .sort(sortConfig)
      .skip(skip)
      .limit(limit)
      .populate('createdBy', 'username');
      
    const totalPages = Math.ceil(total / limit);
    res.render('admin/passages/index', {
      title: 'Listening Passages',
      passages,
      search,
      sort,
      status,
      currentPage: page,
      totalPages,
      total,
      limit
    });
  } catch (error) {
    console.error('Get passages error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to load listening passages: ' + error.message
    });
  }
};
// Create passage form 
exports.getCreatePassageForm = (req, res) => {
  res.render('admin/passages/create', {
    title: 'Create Listening Passage',
    passage: {}
  });
};

// Cấu hình multer để upload file
const storage = multer.diskStorage({
  destination: function(req, file, cb) {
    // Đảm bảo thư mục public/uploads/audio tồn tại
    const uploadDir = path.join(__dirname, '../public/uploads/audio');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function(req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, uniqueSuffix + ext);
  }
});

// Create passage
exports.createPassage = async (req, res) => {
  try {
    const { 
      title,  
      timeLimit
    } = req.body;
    
    let audioUrl = '';
    
    if (req.file) {
      audioUrl = '/public/uploads/audio/' + req.file.filename;
    } else if (req.body.audioUrl) {
      audioUrl = req.body.audioUrl;
    } else {
      return res.status(400).render('admin/passages/create', {
        title: 'Create Listening Passage',
        passage: req.body,
        error: 'Audio file is required'
      });
    }
    
    const passage = new ListeningPassage({
      title,
      audioUrl,
      timeLimit: parseInt(timeLimit),
      isActive: true,
      createdBy: req.session.user.id
    });

    await passage.save();

    res.redirect('/admin/passages');
  } catch (error) {
    console.error('Create passage error:', error);
    res.status(500).render('admin/passages/create', {
      title: 'Create Listening Passage',
      passage: req.body,
      error: 'Failed to create listening passage: ' + error.message
    });
  }
};

// Edit passage form
exports.getEditPassageForm = async (req, res) => {
  try {
    const { passageId } = req.params;
    const passage = await ListeningPassage.findById(passageId);

    if (!passage) {
      return res.status(404).render('error', {
        title: 'Error',
        message: 'Listening passage not found'
      });
    }

    res.render('admin/passages/edit', {
      title: 'Edit Listening Passage',
      passage
    });
  } catch (error) {
    console.error('Edit passage form error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to load listening passage: ' + error.message
    });
  }
};

// Update passage
exports.updatePassage = async (req, res) => {
  try {
    const { passageId } = req.params;
    const { title, timeLimit, isActive } = req.body;
    
    const passage = await ListeningPassage.findById(passageId);
    
    if (!passage) {
      return res.status(404).render('error', {
        title: 'Error',
        message: 'Listening passage not found'
      });
    }
    
    let audioUrl = passage.audioUrl;
    
    // Xử lý file upload từ req.files (cho update)
    if (req.files && req.files.length > 0) {
      const uploadedFile = req.files[0];
      audioUrl = '/uploads/audio/' + uploadedFile.filename;
    } else if (req.body.audioUrl && req.body.audioUrl !== passage.audioUrl) {
      audioUrl = req.body.audioUrl;
    }

    passage.title = title;
    passage.audioUrl = audioUrl;
    passage.timeLimit = parseInt(timeLimit);
    passage.isActive = isActive === 'true' || isActive === true;
    
    await passage.save();
    res.redirect('/admin/passages');
  } catch (error) {
    console.error('Update passage error:', error);
    res.status(500).render('admin/passages/edit', {
      title: 'Edit Listening Passage',
      passage: { ...req.body, _id: req.params.passageId },
      error: 'Failed to update listening passage: ' + error.message
    });
  }
};

// Delete passage
exports.deletePassage = async (req, res) => {
  try {
    const { passageId } = req.params;
    
    console.log('Attempting to delete passage:', passageId);

    // Validate passageId
    if (!passageId || !mongoose.Types.ObjectId.isValid(passageId)) {
      return res.status(400).json({
        success: false,
        message: 'ID passage không hợp lệ'
      });
    }

    // Kiểm tra passage có tồn tại không
    const passage = await ListeningPassage.findById(passageId);
    if (!passage) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy passage'
      });
    }

    // Kiểm tra xem passage có được sử dụng trong tests không
    const testWithPassage = await Test.findOne({
      'passages.passageId': passageId
    });

    if (testWithPassage) {
      return res.status(400).json({
        success: false,
        message: 'Không thể xóa passage đang được sử dụng trong tests'
      });
    }

    // Xóa tất cả questions thuộc passage này
    await Question.deleteMany({ passageId });

    // Xóa file audio nếu có
    if (passage.audioUrl && passage.audioUrl.startsWith('/uploads/')) {
      try {
        const audioPath = path.join(__dirname, '..', 'public', passage.audioUrl);
        await fs.unlink(audioPath);
        console.log('Audio file deleted:', audioPath);
      } catch (err) {
        console.error('Error deleting audio file:', err);
        // Không return error vì file có thể đã bị xóa trước đó
      }
    }

    // Xóa passage
    const result = await ListeningPassage.findByIdAndDelete(passageId);
    console.log('Passage deleted:', result);

    res.json({ 
      success: true,
      message: 'Xóa passage thành công'
    });
  } catch (error) {
    console.error('Delete passage error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi khi xóa passage: ' + error.message
    });
  }
};

// View passage details with questions
exports.getPassageDetails = async (req, res) => {
  try {
    const { passageId } = req.params;
    const passage = await ListeningPassage.findById(passageId);

    if (!passage) {
      return res.status(404).render('error', {
        title: 'Error',
        message: 'Listening passage not found'
      });
    }

    const questions = await Question.find({ passageId })
      .sort({ order: 1 });
      
    // Xử lý dữ liệu câu hỏi matching để đảm bảo correctAnswer có định dạng đúng
    questions.forEach(question => {
      if (question.questionType === 'matching' && question.correctAnswer) {
        // Chuyển đổi correctAnswer thành định dạng chuẩn nếu cần
        if (typeof question.correctAnswer === 'object' && !Array.isArray(question.correctAnswer)) {
          // Nếu correctAnswer là object, chuyển thành mảng các cặp [key, value]
          const formattedAnswer = [];
          for (const [key, value] of Object.entries(question.correctAnswer)) {
            formattedAnswer.push([parseInt(key), parseInt(value)]);
          }
          question.correctAnswer = formattedAnswer;
        }
      }
    });

    const testsUsingPassage = await Test.find({ 'passages.passageId': passageId })
      .select('title difficulty')
      .lean();
    const enhancedTests = testsUsingPassage.map(test => {
      return {
        ...test,
        passageCount: 1, 
        questionCount: questions.length
      };
    });

    // Lấy thông báo thành công từ session (nếu có)
    const successMessage = req.session.successMessage;
    // Xóa thông báo sau khi đã lấy
    delete req.session.successMessage;

    res.render('admin/passages/details', {
      title: passage.title,
      passage,
      questions,
      testsUsingPassage: enhancedTests, 
      questionTypes: [
        { id: 'multiple_choice', name: 'Multiple Choice' },
        { id: 'sentence_completion', name: 'Sentence Completion' },
        { id: 'matching', name: 'Matching' },
        { id: 'form_completion', name: 'Form/Table Completion' },
        { id: 'map_plan_labeling', name: 'Map & Plan Labeling' }
      ],
      successMessage // Truyền thông báo thành công vào template
    });
  } catch (error) {
    console.error('Passage details error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to load passage details: ' + error.message
    });
  }
};
// ===== QUESTIONS MANAGEMENT =====

// Create question form
exports.getCreateQuestionForm = async (req, res) => {
  try {
    const { passageId } = req.params;
    const questionType = req.query.type || 'multiple_choice';
    
    const passage = await ListeningPassage.findById(passageId);

    if (!passage) {
      return res.status(404).render('error', {
        title: 'Error',
        message: 'Listening passage not found'
      });
    }
    const highestOrder = await Question.findOne({ passageId })
      .sort({ order: -1 })
      .select('order');
    
    const nextPosition = highestOrder ? highestOrder.order + 1 : 1;

    // Lấy thông báo thành công từ session (nếu có)
    const successMessage = req.session.successMessage;
    // Xóa thông báo sau khi đã lấy
    delete req.session.successMessage;

    res.render('admin/questions/create', {
      title: 'Create Question',
      passage,
      questionType, 
      questionTypes: [
        { id: 'multiple_choice', name: 'Multiple Choice' },
        { id: 'multiple_answer', name: 'Multiple Answer' },
        { id: 'sentence_completion', name: 'Sentence Completion' },
        { id: 'matching', name: 'Matching' },
        { id: 'form_completion', name: 'Form/Table Completion' },
        { id: 'map_plan_labeling', name: 'Map & Plan Labeling' }
      ],
      nextPosition,
      formData: {},
      createMultiple: req.query.multiple === 'true',
      successMessage // Truyền thông báo thành công vào template
    });
  } catch (error) {
    console.error('Create question form error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to load question form: ' + error.message
    });
  }
};

// Hàm tạo câu hỏi
exports.createQuestion = async (req, res) => {
  try {
    const { passageId, questionType, questionTitle, questionText, score, position } = req.body;
    
    // Khai báo createMultiple một lần duy nhất ở đây
    const createMultiple = req.body.createMultiple;
    
    // Định nghĩa questionTypes
    const questionTypes = [
      { id: 'multiple_choice', name: 'Multiple Choice' },
      { id: 'multiple_answer', name: 'Multiple Answer' },
      { id: 'sentence_completion', name: 'Sentence Completion' },
      { id: 'form_completion', name: 'Form Completion' },
      { id: 'matching', name: 'Matching' },
      { id: 'map_plan_labeling', name: 'Map & Plan Labeling' }
    ];
    
    // Find the passage
    const passage = await ListeningPassage.findById(passageId);
    if (!passage) {
      return res.status(404).render('error', { message: 'Passage not found' });
    }

    // Calculate next position
    const lastQuestion = await Question.findOne({ passageId }).sort({ position: -1 });
    const nextPosition = lastQuestion ? lastQuestion.position + 1 : 1;

    let questionData;

    // Handle different question types
    if (questionType === 'multiple_choice') {
      const { options, correctAnswer, shuffleOptions } = req.body;
      
      if (!options || options.length < 2) {
        throw new Error('Multiple choice questions must have at least 2 options');
      }
      
      questionData = {
        passageId,
        questionType,
        questionText,
        questionTitle: questionTitle || '',
        score: parseFloat(score) || 1,
        order: parseInt(position) || 1,
        explanation: req.body.explanation || '',
        options: options.filter(opt => opt.trim() !== ''),
        correctAnswer: parseInt(correctAnswer),
        shuffleOptions: shuffleOptions === 'true'
      };
    } else if (questionType === 'multiple_answer') {
      const { options, correctAnswers, shuffleOptions } = req.body;
      
      if (!options || options.length < 2) {
        throw new Error('Multiple answer questions must have at least 2 options');
      }
      
      // Đảm bảo correctAnswers là array và có ít nhất 1 đáp án đúng
      let validCorrectAnswers = [];
      if (correctAnswers) {
        if (Array.isArray(correctAnswers)) {
          validCorrectAnswers = correctAnswers.map(answer => parseInt(answer)).filter(answer => !isNaN(answer));
        } else {
          // Nếu chỉ có 1 đáp án được chọn, correctAnswers sẽ là string
          const singleAnswer = parseInt(correctAnswers);
          if (!isNaN(singleAnswer)) {
            validCorrectAnswers = [singleAnswer];
          }
        }
      }
      
      if (validCorrectAnswers.length === 0) {
        throw new Error('Multiple answer questions must have at least one correct answer selected');
      }
      
      questionData = {
        passageId,
        questionType,
        questionText,
        questionTitle: questionTitle || '',
        score: parseFloat(score) || 1,
        order: parseInt(position) || 1,
        explanation: req.body.explanation || '',
        options: options.filter(opt => opt.trim() !== ''),
        correctAnswer: validCorrectAnswers, // Đảm bảo correctAnswer luôn có giá trị
        shuffleOptions: shuffleOptions === 'true'
      };
    } else if (questionType === 'sentence_completion') {
      const { answer, acceptableAnswers, caseSensitive } = req.body;
      
      if (!answer || answer.trim() === '') {
        throw new Error('Sentence completion questions must have an answer');
      }
      
      questionData = {
        passageId,
        questionType,
        questionText,
        questionTitle: questionTitle || '',
        score: parseFloat(score) || 1,
        order: parseInt(position) || 1,
        explanation: req.body.explanation || '',
        correctAnswer: answer.trim(),
        acceptableAnswers: acceptableAnswers ? acceptableAnswers.split(',').map(ans => ans.trim()).filter(ans => ans !== '') : [],
        caseSensitive: caseSensitive === 'true'
      };
    } else if (questionType === 'form_completion') {
      const { 
        fieldLabels, 
        wordLimits, 
        fieldAnswers, 
        alternativeAnswers,
        caseSensitive 
      } = req.body;
      
      // Validate that we have field data
      if (!fieldLabels || !Array.isArray(fieldLabels) || fieldLabels.length === 0) {
        throw new Error('Form completion questions must have at least one field');
      }
      
      if (!fieldAnswers || !Array.isArray(fieldAnswers) || fieldAnswers.length === 0) {
        throw new Error('Form completion questions must have answers for all fields');
      }
      
      // Build formFields and correctAnswer object
      const validFields = [];
      const correctAnswerObj = {};
      
      for (let i = 0; i < fieldLabels.length; i++) {
        if (fieldLabels[i] && fieldLabels[i].trim() !== '' && 
            fieldAnswers[i] && fieldAnswers[i].trim() !== '') {
          
          const fieldId = `field_${i}`;
          const field = {
            fieldId: fieldId,
            label: fieldLabels[i].trim(),
            type: 'text',
            wordLimit: parseInt(wordLimits[i]) || 1,
            caseSensitive: Array.isArray(caseSensitive) ? caseSensitive.includes('true') : false
          };
          
          // Xử lý acceptable answers cho field này
          const acceptableAnswersForField = [fieldAnswers[i].trim()];
          
          // Thêm alternative answers nếu có
          if (alternativeAnswers && alternativeAnswers[i] && Array.isArray(alternativeAnswers[i])) {
            alternativeAnswers[i].forEach(altAnswer => {
              if (altAnswer && altAnswer.trim() !== '' && !acceptableAnswersForField.includes(altAnswer.trim())) {
                acceptableAnswersForField.push(altAnswer.trim());
              }
            });
          }
          
          field.acceptableAnswers = acceptableAnswersForField;
          validFields.push(field);
          
          // Add to correctAnswer object (đáp án chính)
          correctAnswerObj[fieldId] = fieldAnswers[i].trim();
        }
      }
      
      if (validFields.length === 0) {
        throw new Error('Form completion questions must have at least one valid field with label and answer');
      }
      
      // Set the correct field names for the model
      questionData = {
        passageId,
        questionType,
        questionText,
        questionTitle: questionTitle || '',
        score: parseFloat(score) || 1,
        order: parseInt(position) || 1,
        explanation: req.body.explanation || '',
        formFields: validFields,
        correctAnswer: correctAnswerObj
      };
    } else if (questionType === 'matching') {
      const { itemsA, itemsB, columnALabel, columnBLabel, matchingType } = req.body;
      
      // Lấy matches data - có thể là array hoặc object
      let matches = req.body.matches || {};
      
      // Debug: Log toàn bộ req.body
      console.log('Full request body:', JSON.stringify(req.body, null, 2));
      console.log('Matches received:', matches);
      console.log('Matches type:', Array.isArray(matches) ? 'array' : typeof matches);
      
      // Validate required fields
      if (!itemsA || !itemsB) {
        return res.status(400).render('admin/questions/create', {
          passage,
          questionTypes,
          questionType,
          nextPosition,
          error: 'Items A and Items B are required for matching questions'
        });
      }

      // Filter out empty items
      const filteredItemsA = itemsA.filter(item => item && item.trim() !== '');
      const filteredItemsB = itemsB.filter(item => item && item.trim() !== '');
      
      if (filteredItemsA.length < 2 || filteredItemsB.length < 2) {
        return res.status(400).render('admin/questions/create', {
          passage,
          questionTypes,
          questionType,
          nextPosition,
          error: 'At least 2 items are required in each column'
        });
      }

      // Process matches - xử lý cả array và object
      const processedMatches = {};
      let hasValidMatches = false;
      
      if (Array.isArray(matches)) {
        // Nếu matches là array, convert thành object
        matches.forEach((itemBIndex, itemAIndex) => {
          console.log(`Processing array match: itemA[${itemAIndex}] -> itemB[${itemBIndex}]`);
          
          if (itemBIndex !== undefined && 
              itemBIndex !== null && 
              itemBIndex !== '' && 
              itemBIndex !== 'undefined' &&
              !isNaN(parseInt(itemBIndex))) {
            
            const parsedItemBIndex = parseInt(itemBIndex);
            if (parsedItemBIndex >= 0 && parsedItemBIndex < filteredItemsB.length) {
              processedMatches[itemAIndex] = parsedItemBIndex;
              hasValidMatches = true;
              console.log(`✓ Valid array match: ${filteredItemsA[itemAIndex]} -> ${filteredItemsB[parsedItemBIndex]}`);
            }
          }
        });
      } else if (matches && typeof matches === 'object') {
        // Xử lý object như cũ
        Object.keys(matches).forEach(itemAIndex => {
          const itemBIndex = matches[itemAIndex];
          console.log(`Processing object match: itemA[${itemAIndex}] -> itemB[${itemBIndex}]`);
          
          if (itemBIndex !== undefined && 
              itemBIndex !== null && 
              itemBIndex !== '' && 
              itemBIndex !== 'undefined' &&
              !isNaN(parseInt(itemBIndex))) {
            
            const parsedItemBIndex = parseInt(itemBIndex);
            if (parsedItemBIndex >= 0 && parsedItemBIndex < filteredItemsB.length) {
              processedMatches[itemAIndex] = parsedItemBIndex;
              hasValidMatches = true;
              console.log(`✓ Valid object match: ${filteredItemsA[itemAIndex]} -> ${filteredItemsB[parsedItemBIndex]}`);
            }
          }
        });
      }

      console.log('Final processed matches:', processedMatches);
      console.log('Has valid matches:', hasValidMatches);

      if (!hasValidMatches) {
        return res.status(400).render('admin/questions/create', {
          passage,
          questionTypes,
          questionType,
          nextPosition,
          error: 'At least one match must be defined. Please select matching items from the dropdowns.',
          formData: {
            itemsA: filteredItemsA,
            itemsB: filteredItemsB,
            columnALabel,
            columnBLabel,
            matchingType
          }
        });
      }

      // Validate và map matchingType - SỬA MAPPING CHO ĐÚNG
      let finalMatchingType;
      console.log(`Original matchingType from form: ${matchingType}`);

      if (matchingType === 'extraOption') {
        finalMatchingType = 'oneToMany'; // Map extraOption thành oneToMany
        console.log('Mapped extraOption to oneToMany');
      } else if (matchingType === 'manyOptions') {
        finalMatchingType = 'oneToMany'; // Map manyOptions thành oneToMany (backup)
        console.log('Mapped manyOptions to oneToMany');
      } else {
        const validMatchingTypes = ['oneToOne', 'oneToMany', 'manyToOne'];
        finalMatchingType = validMatchingTypes.includes(matchingType) ? matchingType : 'oneToOne';
        console.log(`Using original or default matchingType: ${finalMatchingType}`);
      }

      console.log(`Final matchingType for database: ${finalMatchingType}`);

      questionData = {
        passageId,
        questionType,
        questionTitle: questionTitle || '',
        questionText,
        score: parseInt(score),
        order: position ? parseInt(position) : nextPosition,
        
        matchingItems: {
          itemsA: filteredItemsA,
          itemsB: filteredItemsB,
          matchingType: finalMatchingType, // Bây giờ sẽ là oneToMany khi chọn extraOption
          columnALabel: columnALabel || 'Column A',
          columnBLabel: columnBLabel || 'Column B'
        },
        
        matches: processedMatches,
        correctAnswer: processedMatches,
        shuffleOptions: req.body.shuffleOptions === 'on'
      };
    } else if (questionType === 'map_plan_labeling') {
      const { labelLabels, labelAnswers, wordLimits, caseSensitive, alternativeAnswers } = req.body;
      
      if (!labelLabels || !labelAnswers) {
        throw new Error('Map & Plan Labeling questions must have labels and answers');
      }

      // Xử lý upload ảnh
      let questionImage = '';
      if (req.file) {
        console.log('File uploaded:', req.file.filename);
        questionImage = '/uploads/images/' + req.file.filename;
        console.log('Image path saved:', questionImage);
      } else {
        console.log('No file uploaded');
      }

      const validFields = [];
      const correctAnswerObj = {};
      
      for (let i = 0; i < labelLabels.length; i++) {
        if (labelLabels[i] && labelLabels[i].trim() !== '' && labelAnswers[i] && labelAnswers[i].trim() !== '') {
          const fieldId = `label_${i}`;
          const field = {
            fieldId: fieldId,
            label: labelLabels[i].trim(),
            wordLimit: parseInt(wordLimits[i]) || 1,
            caseSensitive: Array.isArray(caseSensitive) ? caseSensitive.includes('true') : false
          };
          
          // Xử lý acceptable answers cho field này
          const acceptableAnswersForField = [labelAnswers[i].trim()];
          
          // Thêm alternative answers nếu có
          if (alternativeAnswers && alternativeAnswers[i] && Array.isArray(alternativeAnswers[i])) {
            alternativeAnswers[i].forEach(altAnswer => {
              if (altAnswer && altAnswer.trim() !== '' && !acceptableAnswersForField.includes(altAnswer.trim())) {
                acceptableAnswersForField.push(altAnswer.trim());
              }
            });
          }
          
          field.acceptableAnswers = acceptableAnswersForField;
          validFields.push(field);
          
          // Add to correctAnswer object
          correctAnswerObj[fieldId] = labelAnswers[i].trim();
        }
      }
      
      if (validFields.length === 0) {
        throw new Error('Map & Plan Labeling questions must have at least one valid label field with label and answer');
      }
      
      questionData = {
        passageId,
        questionType,
        questionText,
        questionTitle: questionTitle || '',
        questionImage: questionImage,
        score: parseFloat(score) || 1,
        order: parseInt(position) || 1,
        explanation: req.body.explanation || '',
        labelFields: validFields,
        correctAnswer: correctAnswerObj
      };
    }

    // Create the question
    const question = new Question(questionData);
    await question.save();

    // Check if user wants to create multiple questions
    if (createMultiple) {
      // Set success message in session
      req.session.successMessage = 'Question created successfully';
      // Redirect back to create form
      return res.redirect(`/admin/passages/${passageId}/questions/create?type=${questionType}&multiple=true`);
    } else {
      // Set success message in session for passage details
      req.session.successMessage = 'Question created successfully';
      // Redirect to passage detail page
      res.redirect(`/admin/passages/${passageId}`);
    }
    
  } catch (error) {
    console.error('Create question error:', error);
    
    // Đảm bảo có questionTypes trong error handling
    const questionTypes = [
      { id: 'multiple_choice', name: 'Multiple Choice' },
      { id: 'multiple_answer', name: 'Multiple Answer' },
      { id: 'sentence_completion', name: 'Sentence Completion' },
      { id: 'form_completion', name: 'Form Completion' },
      { id: 'matching', name: 'Matching' },
      { id: 'map_plan_labeling', name: 'Map & Plan Labeling' }
    ];
    
    // Get passage and question types for re-rendering form
    try {
      const passage = await ListeningPassage.findById(req.body.passageId);
      
      res.status(500).render('admin/questions/create', {
        title: 'Create Question',
        passage,
        questionType: req.body.questionType || 'multiple_choice',
        questionTypes,
        nextPosition: 1,
        error: 'Failed to create question: ' + error.message,
        formData: req.body // Pass back form data to preserve user input
      });
    } catch (renderError) {
      console.error('Render error:', renderError);
      res.status(500).render('error', {
        title: 'Error',
        message: 'Failed to render error page: ' + error.message
      });
    }
  }
};

// Hàm hiển thị form chỉnh sửa
exports.getEditQuestionForm = async (req, res) => {
  try {
    const { questionId } = req.params;
    console.log(`Getting edit form for question: ${questionId}`);
    
    const Question = require('../models/Question');
    const ListeningPassage = require('../models/ListeningPassage'); // Sử dụng ListeningPassage thay vì Passage
    
    const question = await Question.findById(questionId);

    if (!question) {
      console.log(`Question not found: ${questionId}`);
      return res.status(404).render('error', {
        title: 'Error',
        message: 'Question not found'
      });
    }

    // Tìm passage riêng biệt thay vì dùng populate
    const passage = await ListeningPassage.findById(question.passageId);
    
    if (!passage) {
      console.log(`Passage not found: ${question.passageId}`);
      return res.status(404).render('error', {
        title: 'Error',
        message: 'Passage not found'
      });
    }

    console.log(`Question found: ${question.questionType}`);
    res.render('admin/questions/edit', {
      title: 'Edit Question',
      question,
      passage, // Truyền passage object riêng biệt
      questionTypes: [
        { id: 'multiple_choice', name: 'Multiple Choice' },
        { id: 'multiple_answer', name: 'Multiple Answer' },
        { id: 'sentence_completion', name: 'Sentence Completion' },
        { id: 'matching', name: 'Matching' },
        { id: 'form_completion', name: 'Form/Table Completion' }
      ]
    });
  } catch (error) {
    console.error('Edit question form error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to load question: ' + error.message
    });
  }
};

// Hàm cập nhật câu hỏi
exports.updateQuestion = async (req, res) => {
  try {
    const { questionId } = req.params;
    const Question = require('../models/Question');
    
    const question = await Question.findById(questionId);
    
    if (!question) {
      return res.status(404).render('error', {
        title: 'Error',
        message: 'Question not found'
      });
    }
    
    // Extract basic fields
    const {
      questionText,
      questionTitle,
      score,
      position,
      explanation
    } = req.body;
    
    // Update basic question info
    question.questionText = questionText;
    question.questionTitle = questionTitle || '';
    question.score = parseFloat(score) || 1;
    question.order = parseInt(position) || 1;
    question.explanation = explanation || '';
    
    // Update specific fields based on question type
    if (question.questionType === 'multiple_choice') {
      const { options, correctAnswer, shuffleOptions } = req.body;
      
      // Kiểm tra options tồn tại và là array
      if (!options || !Array.isArray(options)) {
        throw new Error('Options are required for multiple choice questions');
      }
      
      question.options = options.filter(opt => opt && opt.trim() !== '');
      question.correctAnswer = parseInt(correctAnswer);
      question.shuffleOptions = shuffleOptions === 'on' || shuffleOptions === 'true';
      
    } else if (question.questionType === 'multiple_answer') {
      const { options, correctAnswers, shuffleOptions } = req.body;
      
      // Kiểm tra options tồn tại và là array
      if (!options || !Array.isArray(options)) {
        throw new Error('Options are required for multiple answer questions');
      }
      
      question.options = options.filter(opt => opt && opt.trim() !== '');
      
      // Xử lý correctAnswers
      let validCorrectAnswers = [];
      if (correctAnswers) {
        if (Array.isArray(correctAnswers)) {
          validCorrectAnswers = correctAnswers.map(answer => parseInt(answer)).filter(answer => !isNaN(answer));
        } else {
          const singleAnswer = parseInt(correctAnswers);
          if (!isNaN(singleAnswer)) {
            validCorrectAnswers = [singleAnswer];
          }
        }
      }
      
      if (validCorrectAnswers.length === 0) {
        throw new Error('Multiple answer questions must have at least one correct answer selected');
      }
      
      question.correctAnswer = validCorrectAnswers;
      question.shuffleOptions = shuffleOptions === 'on' || shuffleOptions === 'true';
      
    } else if (question.questionType === 'sentence_completion') {
      const { answer, acceptableAnswers, caseSensitive } = req.body;
      
      if (!answer || answer.trim() === '') {
        throw new Error('Sentence completion questions must have an answer');
      }
      
      question.correctAnswer = answer.trim();
      question.acceptableAnswers = acceptableAnswers ? acceptableAnswers.split(',').map(ans => ans.trim()).filter(ans => ans !== '') : [];
      question.caseSensitive = caseSensitive === 'on' || caseSensitive === 'true';
      
    } else if (question.questionType === 'form_completion') {
      const { 
        fieldLabels, 
        wordLimits, 
        fieldAnswers, 
        alternativeAnswers,
        caseSensitive 
      } = req.body;
      
      // Kiểm tra các arrays tồn tại
      if (!fieldLabels || !Array.isArray(fieldLabels) || !fieldAnswers || !Array.isArray(fieldAnswers)) {
        throw new Error('Field labels and answers are required for form completion questions');
      }
      
      // Rebuild formFields và correctAnswer
      const validFields = [];
      const correctAnswerObj = {};
      
      for (let i = 0; i < fieldLabels.length; i++) {
        if (fieldLabels[i] && fieldLabels[i].trim() !== '' && 
            fieldAnswers[i] && fieldAnswers[i].trim() !== '') {
          
          const fieldId = `field_${i}`;
          
          // Xử lý alternative answers cho field này
          let alternatives = [fieldAnswers[i].trim()];
          if (alternativeAnswers && alternativeAnswers[i] && Array.isArray(alternativeAnswers[i])) {
            const validAlternatives = alternativeAnswers[i]
              .filter(alt => alt && alt.trim() !== '')
              .map(alt => alt.trim());
            alternatives = alternatives.concat(validAlternatives);
          }
          
          const field = {
            fieldId: fieldId,
            label: fieldLabels[i].trim(),
            wordLimit: wordLimits && wordLimits[i] ? parseInt(wordLimits[i]) : 1,
            acceptableAnswers: alternatives,
            caseSensitive: caseSensitive === 'on' || caseSensitive === 'true'
          };
          
          validFields.push(field);
          correctAnswerObj[fieldId] = fieldAnswers[i].trim();
        }
      }
      
      if (validFields.length === 0) {
        throw new Error('Form completion questions must have at least one field');
      }
      
      question.formFields = validFields;
      question.correctAnswer = correctAnswerObj;
      question.caseSensitive = caseSensitive === 'on' || caseSensitive === 'true';
      
    } else if (question.questionType === 'matching') {
      const { itemsA, itemsB, matches, shuffleOptions } = req.body;
      
      // Kiểm tra itemsA và itemsB tồn tại
      if (!itemsA || !Array.isArray(itemsA) || !itemsB || !Array.isArray(itemsB)) {
        throw new Error('Items A and Items B are required for matching questions');
      }
      
      const validItemsA = itemsA.filter(item => item && item.trim() !== '');
      const validItemsB = itemsB.filter(item => item && item.trim() !== '');
      
      if (validItemsA.length === 0 || validItemsB.length === 0) {
        throw new Error('Matching questions must have at least one item in each column');
      }
      
      question.matchingItems = {
        itemsA: validItemsA,
        itemsB: validItemsB,
        matchingType: 'oneToOne'
      };
      
      // Xử lý matches object
      const validMatches = {};
      if (matches && typeof matches === 'object') {
        Object.keys(matches).forEach(key => {
          const value = matches[key];
          if (value !== '' && !isNaN(parseInt(value))) {
            validMatches[key] = parseInt(value);
          }
        });
      }
      
      question.matches = validMatches;
      question.correctAnswer = validMatches;
      question.shuffleOptions = shuffleOptions === 'on' || shuffleOptions === 'true';
    } else if (question.questionType === 'map_plan_labeling') {
      const { labelLabels, labelAnswers, wordLimits, caseSensitive, alternativeAnswers } = req.body;
      
      // Xử lý upload ảnh mới (nếu có)
      if (req.file) {
        question.questionImage = '/uploads/images/' + req.file.filename;
      }
      
      // Kiểm tra các arrays tồn tại
      if (!labelLabels || !Array.isArray(labelLabels) || !labelAnswers || !Array.isArray(labelAnswers)) {
        throw new Error('Label labels and answers are required for map & plan labeling questions');
      }
      
      // Rebuild labelFields và correctAnswer
      const validFields = [];
      const correctAnswerObj = {};
      
      for (let i = 0; i < labelLabels.length; i++) {
        if (labelLabels[i] && labelLabels[i].trim() !== '' && 
            labelAnswers[i] && labelAnswers[i].trim() !== '') {
          
          const fieldId = `label_${i}`;
          
          // Xử lý alternative answers cho field này
          let alternatives = [labelAnswers[i].trim()];
          if (alternativeAnswers && alternativeAnswers[i] && Array.isArray(alternativeAnswers[i])) {
            const validAlternatives = alternativeAnswers[i]
              .filter(alt => alt && alt.trim() !== '')
              .map(alt => alt.trim());
            alternatives = alternatives.concat(validAlternatives);
          }
          
          const field = {
            fieldId: fieldId,
            label: labelLabels[i].trim(),
            wordLimit: wordLimits && wordLimits[i] ? parseInt(wordLimits[i]) : 1,
            acceptableAnswers: alternatives,
            caseSensitive: caseSensitive === 'on' || caseSensitive === 'true'
          };
          
          validFields.push(field);
          correctAnswerObj[fieldId] = labelAnswers[i].trim();
        }
      }
      
      if (validFields.length === 0) {
        throw new Error('Map & Plan Labeling questions must have at least one label field');
      }
      
      question.labelFields = validFields;
      question.correctAnswer = correctAnswerObj;
    }
    
    await question.save();
    res.redirect(`/admin/passages/${question.passageId}`);
    
  } catch (error) {
    console.error('Update question error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to update question: ' + error.message
    });
  }
};

// Delete question
exports.deleteQuestion = async (req, res) => {
  try {
    const { questionId } = req.params;
    
    const testWithQuestion = await Test.findOne({
      'passages.questions': questionId
    });

    if (testWithQuestion) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete question that is used in tests'
      });
    }

    const result = await Question.findByIdAndDelete(questionId);
    
    if (!result) {
      return res.status(404).json({
        success: false,
        message: 'Question not found'
      });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Delete question error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete question: ' + error.message
    });
  }
};

// ===== TESTS MANAGEMENT =====
// Get all tests
exports.getTests = async (req, res) => {
  try {
    const search = req.query.search || '';
    const sort = req.query.sort || 'newest';

    let query = {};
    
    if (search) {
      query.title = { $regex: search, $options: 'i' };
    }
    
    // Sort options
    let sortOption = {};
    switch (sort) {
      case 'oldest':
        sortOption = { createdAt: 1 };
        break;
      case 'title-asc':
        sortOption = { title: 1 };
        break;
      case 'title-desc':
        sortOption = { title: -1 };
        break;
      case 'newest':
      default:
        sortOption = { createdAt: -1 };
        break;
    }
    
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 3; // Default 3 tests per page
    const skip = (page - 1) * limit;
    
    // Get tests with question count calculation
    const tests = await Test.find(query)
      .sort(sortOption)
      .skip(skip)
      .limit(limit)
      .populate('createdBy', 'username');
    
    // Calculate question count for each test
    const testsWithCounts = await Promise.all(tests.map(async (test) => {
      const questionCount = test.passages.reduce((total, passage) => {
        return total + (passage.questions ? passage.questions.length : 0);
      }, 0);
      
      return {
        ...test.toObject(),
        questionCount
      };
    }));
    
    const totalTests = await Test.countDocuments(query);
    const totalPages = Math.ceil(totalTests / limit);

    res.render('admin/tests/index', {
      title: 'Quản lý Listening Tests',
      tests: testsWithCounts,
      search,
      sort,
      currentPage: page,
      totalPages,
      totalTests,
      limit
    });
  } catch (error) {
    console.error('Get tests error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to load tests: ' + error.message
    });
  }
};

// Create test form
exports.getCreateTestForm = async (req, res) => {
  try {
    const passages = await ListeningPassage.find({ isActive: true })
      .sort({ title: 1 });
      
    const passagesWithCounts = await Promise.all(passages.map(async (passage) => {
      const questionCount = await Question.countDocuments({ passageId: passage._id });
      
      // Get question type statistics for this passage
      const questionTypes = await Question.aggregate([
        { $match: { passageId: passage._id } },
        { $group: { _id: '$questionType', count: { $sum: 1 } } }
      ]);
      
      const questionTypeStats = questionTypes.reduce((stats, type) => {
        stats[type._id] = type.count;
        return stats;
      }, {});
      
      return {
        ...passage.toObject(),
        questionCount,
        questionTypeStats
      };
    }));

    res.render('admin/tests/create', {
      title: 'Create Listening Test',
      passages: passagesWithCounts.filter(p => p.questionCount > 0)
    });
  } catch (error) {
    console.error('Create test form error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to load test form: ' + error.message
    });
  }
};

// Create test
exports.createTest = async (req, res) => {
  try {
    const { 
      title, 
      description, 
      timeLimit, 
      difficulty, 
      passageIds, 
      questionIds,
      questionTypeConfig,
      selectionMode,
      isPublished
    } = req.body;

    if (!title || !timeLimit) {
      return res.status(400).render('admin/tests/create', {
        title: 'Create Listening Test',
        error: 'Title and time limit are required',
        passages: []
      });
    }

    const passageIdsArray = Array.isArray(passageIds) ? passageIds : (passageIds ? [passageIds] : []);
    
    // Validate that we have passages
    if (passageIdsArray.length === 0) {
      const allPassages = await ListeningPassage.find({ isActive: true });
      return res.status(400).render('admin/tests/create', {
        title: 'Create Listening Test',
        error: 'Please select at least one passage',
        passages: allPassages
      });
    }

    let questionIdsObject = {};
    let allQuestionIds = [];
    let passages = [];
    let questions = [];

    if (selectionMode === 'auto' && questionTypeConfig) {
      // Auto selection mode - use question type configuration
      let questionTypeConfigObject = {};
      try {
        questionTypeConfigObject = typeof questionTypeConfig === 'string' ? 
          JSON.parse(questionTypeConfig) : questionTypeConfig;
      } catch (error) {
        console.error('Error parsing questionTypeConfig:', error);
        questionTypeConfigObject = {};
      }

      // Check if we have valid question type configuration
      const hasValidQuestionTypes = Object.values(questionTypeConfigObject).some(count => count > 0);
      if (!hasValidQuestionTypes) {
        const allPassages = await ListeningPassage.find({ isActive: true });
        return res.status(400).render('admin/tests/create', {
          title: 'Create Listening Test',
          error: 'Please select at least one question type with a count greater than 0',
          passages: allPassages
        });
      }

      // Auto-select questions based on type configuration
      for (const passageId of passageIdsArray) {
        const passageQuestions = [];
        const passageQuestionIds = [];

        for (const [questionType, count] of Object.entries(questionTypeConfigObject)) {
          if (count > 0) {
            // Find questions of this type for this passage
            const questionsOfType = await Question.find({
              passageId: passageId,
              questionType: questionType
            }).limit(count).sort({ order: 1 });

            for (const question of questionsOfType) {
              passageQuestionIds.push(question._id.toString());
              allQuestionIds.push(question._id);
            }
          }
        }

        if (passageQuestionIds.length > 0) {
          questionIdsObject[passageId] = passageQuestionIds;
        }
      }

      // Get all selected questions
      questions = await Question.find({
        _id: { $in: allQuestionIds }
      });

      passages = passageIdsArray.map(passageId => ({
        passageId,
        questions: questionIdsObject[passageId] || []
      }));

    } else {
      // Manual selection mode - use provided questionIds
      if (questionIds) {
        if (typeof questionIds === 'object') {
          questionIdsObject = questionIds;
        } else if (typeof questionIds === 'string' && questionIds.trim() !== '') {
          try {
            questionIdsObject = JSON.parse(questionIds);
          } catch (error) {
            console.error('Error parsing questionIds:', error);
            questionIdsObject = {};
          }
        }
      }
      
      allQuestionIds = Object.values(questionIdsObject).flat();
      if (allQuestionIds.length === 0) {
        const allPassages = await ListeningPassage.find({ isActive: true });
        return res.status(400).render('admin/tests/create', {
          title: 'Create Listening Test',
          error: 'Please select at least one question',
          passages: allPassages
        });
      }
      
      passages = passageIdsArray.map(passageId => ({
        passageId,
        questions: questionIdsObject[passageId] || []
      }));
      
      questions = await Question.find({
        _id: { $in: allQuestionIds }
      });
    }
    
    const totalScore = questions.reduce((sum, q) => sum + q.score, 0);

    const test = new Test({
      title,
      description,
      timeLimit: parseInt(timeLimit),
      difficulty: 'medium', 
      passages,
      totalScore,
      tags: [], 
      isPublished: isPublished === 'true',
      createdBy: req.session.user.id
    });

    await test.save();
    res.redirect('/admin/tests');
  } catch (error) {
    console.error('Create test error:', error);
    
    const passages = await ListeningPassage.find({ isActive: true });
    
    res.status(500).render('admin/tests/create', {
      title: 'Create Listening Test',
      error: 'Failed to create test: ' + error.message,
      passages
    });
  }
};

// Get passage questions (AJAX)
exports.getPassageQuestions = async (req, res) => {
  try {
    const { passageId } = req.params;
    
    const questions = await Question.find({ passageId })
      .sort({ order: 1 });
    
    res.json({
      success: true,
      questions
    });
  } catch (error) {
    console.error('Get passage questions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load questions: ' + error.message
    });
  }
};

// Edit test form
exports.getEditTestForm = async (req, res) => {
  try {
    const { testId } = req.params;
    
    const test = await Test.findById(testId)
      .populate('passages.passageId')
      .populate('passages.questions');
    
    if (!test) {
      return res.status(404).render('error', {
        title: 'Error',
        message: 'Test not found'
      });
    }

    // Get all passages for selection
    const allPassages = await ListeningPassage.find();
    const passageQuestions = {};
    for (const passage of test.passages) {
      const questions = await Question.find({ passageId: passage.passageId._id })
        .sort({ order: 1 });
      
      passageQuestions[passage.passageId._id] = questions;
    }

    res.render('admin/tests/edit', {
      title: 'Edit Test',
      test,
      allPassages,
      passageQuestions,
      difficultyLevels: ['easy', 'medium', 'hard']
    });
  } catch (error) {
    console.error('Edit test form error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to load test: ' + error.message
    });
  }
};

// Update test
exports.updateTest = async (req, res) => {
  try {
    const { testId } = req.params;
    const { 
      title, 
      description, 
      timeLimit, 
      difficulty, 
      passageIds, 
      questionIds,
      tags,
      isPublished
    } = req.body;
    


    // Get current test to preserve existing passages/questions if none selected
    const currentTest = await Test.findById(testId);
    if (!currentTest) {
      return res.status(404).render('error', {
        title: 'Error',
        message: 'Test not found'
      });
    }
    
    // Prepare passages and questions structure
    const passageIdsArray = Array.isArray(passageIds) ? passageIds : (passageIds ? [passageIds] : []);
    
    let questionIdsObject = {};
    if (questionIds) {
      if (typeof questionIds === 'object') {
        questionIdsObject = questionIds;
      } else if (typeof questionIds === 'string' && questionIds.trim() !== '') {
        try {
          questionIdsObject = JSON.parse(questionIds);
        } catch (error) {
          console.error('Error parsing questionIds:', error);
          questionIdsObject = {};
        }
      }
    }
    
    // If no passages selected, keep existing passages
    let finalPassages;
    if (passageIdsArray.length === 0) {
      console.log('No passages selected, keeping existing passages');
      finalPassages = currentTest.passages;
    } else {
      // Validate that we have questions for selected passages
      const allQuestionIds = Object.values(questionIdsObject).flat();
      if (allQuestionIds.length === 0) {
        return res.status(400).render('error', {
          title: 'Error',
          message: 'Please select at least one question for the selected passages'
        });
      }
      
      finalPassages = passageIdsArray.map(passageId => ({
        passageId,
        questions: questionIdsObject[passageId] || []
      }));
    }
    
    // Calculate total score based on finalPassages
    let totalScore = 0;
    if (passageIdsArray.length > 0) {
      // If passages were modified, recalculate score
      const allQuestionIds = Object.values(questionIdsObject).flat();
      const questions = await Question.find({
        _id: { $in: allQuestionIds }
      });
      totalScore = questions.reduce((sum, q) => sum + q.score, 0);
    } else {
      // Keep existing total score if passages not modified
      totalScore = currentTest.totalScore;
    }

    const tagsArray = tags 
      ? tags.split(',').map(tag => tag.trim()) 
      : [];

    const test = await Test.findByIdAndUpdate(
      testId,
      {
        title,
        description,
        timeLimit: parseInt(timeLimit),
        difficulty,
        passages: finalPassages,
        totalScore,
        tags: tagsArray,
        isPublished: isPublished === 'true'
      },
      { new: true, runValidators: true }
    );

    if (!test) {
      return res.status(404).render('error', {
        title: 'Error',
        message: 'Test not found'
      });
    }

    res.redirect('/admin/tests');
  } catch (error) {
    console.error('Update test error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to update test: ' + error.message
    });
  }
};

// Delete test
exports.deleteTest = async (req, res) => {
  try {
    const { testId } = req.params;
    
    console.log('Attempting to delete test:', testId);

    // Validate testId
    if (!testId || !mongoose.Types.ObjectId.isValid(testId)) {
      return res.status(400).json({
        success: false,
        message: 'ID bài test không hợp lệ'
      });
    }

    // Kiểm tra test có tồn tại không
    const existingTest = await Test.findById(testId);
    if (!existingTest) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy bài test'
      });
    }

    // Kiểm tra xem test có được sử dụng trong test pools không
    const poolWithTest = await TestPool.findOne({
      tests: testId
    });

    if (poolWithTest) {
      return res.status(400).json({
        success: false,
        message: 'Không thể xóa bài test đang được sử dụng trong test pools'
      });
    }

    // Kiểm tra xem có user attempts không
    const testAttempts = await UserAttempt.findOne({
      testId
    });

    if (testAttempts) {
      return res.status(400).json({
        success: false,
        message: 'Không thể xóa bài test đã có người làm'
      });
    }

    // Xóa test
    const result = await Test.findByIdAndDelete(testId);
    
    console.log('Delete result:', result);

    res.json({ 
      success: true,
      message: 'Xóa bài test thành công'
    });
  } catch (error) {
    console.error('Delete test error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi khi xóa bài test: ' + error.message
    });
  }
};

// ===== TEST POOLS MANAGEMENT =====
// Get all test pools
exports.getTestPools = async (req, res) => {
  try {
    const search = req.query.search || '';
    
    let query = {};
    
    if (search) {
      query.name = { $regex: search, $options: 'i' };
    }
    
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    const pools = await TestPool.find(query)
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(limit)
      .populate('createdBy', 'username')
      .populate('tests', 'title');
    
    const total = await TestPool.countDocuments(query);
    const totalPages = Math.ceil(total / limit);

    res.render('admin/pools/index', {
      title: 'Test Pools',
      pools,
      search,
      currentPage: page,
      totalPages,
      total,
      limit
    });
  } catch (error) {
    console.error('Get test pools error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to load test pools: ' + error.message
    });
  }
};

// Create test pool form - Fixed Version
exports.getCreateTestPoolForm = async (req, res) => {
  try {
    const tests = await Test.find()
      .sort({ createdAt: 1 });

    const safeTests = tests.map(test => {
      return {
        _id: test._id,
        title: test.title,
        timeLimit: test.timeLimit,
        questionCount: test.passages ? test.passages.reduce((total, passage) => {
          return total + (passage.questions ? passage.questions.length : 0);
        }, 0) : 0
      };
    });
    const questionTypes = [
      'multiple_choice',
      'multiple_answer',
      'sentence_completion', 
      'matching',
      'form_completion',
      'map_plan_labeling'
    ];

    res.render('admin/pools/create', {
      title: 'Create Test Pool',
      tests: safeTests,
      questionTypes
    });
  } catch (error) {
    console.error('Create test pool form error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to load test pool form: ' + error.message
    });
  }
};
// Create test pool - Fixed Version
exports.createTestPool = async (req, res) => {
  try {
    const { 
      name, 
      description,
      poolType, 
      testIds, 
      criteria 
    } = req.body;

    if (!name) {
      const tests = await Test.find().sort({ createdAt: 1 });
      const safeTests = tests.map(test => ({
        _id: test._id,
        title: test.title,
        timeLimit: test.timeLimit,
        questionCount: test.passages ? test.passages.reduce((total, passage) => {
          return total + (passage.questions ? passage.questions.length : 0);
        }, 0) : 0
      }));
      
      const questionTypes = [
        'multiple_choice',
        'multiple_answer',
        'sentence_completion', 
        'matching',
        'form_completion',
        'map_plan_labeling'
      ];
      
      return res.status(400).render('admin/pools/create', {
        title: 'Create Test Pool',
        error: 'Pool name is required',
        tests: safeTests,
        questionTypes
      });
    }
    
    const poolData = {
      name,
      description: description || '',
      tests: [],
      criteria: {},
      createdBy: req.session.user.id
    };
    
    if (poolType === 'specific') {
      if (!testIds || (Array.isArray(testIds) && testIds.length === 0)) {
        const tests = await Test.find().sort({ createdAt: 1 });
        const safeTests = tests.map(test => ({
          _id: test._id,
          title: test.title,
          timeLimit: test.timeLimit,
          questionCount: test.passages ? test.passages.reduce((total, passage) => {
            return total + (passage.questions ? passage.questions.length : 0);
          }, 0) : 0
        }));
        
        const questionTypes = [
          'multiple_choice',
          'multiple_answer',
          'sentence_completion', 
          'matching',
          'form_completion',
          'map_plan_labeling'
        ];
        
        return res.status(400).render('admin/pools/create', {
          title: 'Create Test Pool',
          error: 'Please select at least one test',
          tests: safeTests,
          questionTypes
        });
      }
      poolData.tests = Array.isArray(testIds) ? testIds : [testIds];
    } else if (poolType === 'criteria') {
      if (criteria) {
        poolData.criteria = criteria;
      }
    }
    const pool = new TestPool(poolData);
    await pool.save();
    
    res.redirect('/admin/pools');
  } catch (error) {
    console.error('Create test pool error:', error);
    const tests = await Test.find().sort({ createdAt: 1 });
    const safeTests = tests.map(test => ({
      _id: test._id,
      title: test.title,
      timeLimit: test.timeLimit,
      questionCount: test.passages ? test.passages.reduce((total, passage) => {
        return total + (passage.questions ? passage.questions.length : 0);
      }, 0) : 0
    }));
    
    const questionTypes = [
      'multiple_choice',
      'multiple_answer',
      'sentence_completion', 
      'matching',
      'form_completion',
      'map_plan_labeling'
    ];
    
    res.status(500).render('admin/pools/create', {
      title: 'Create Test Pool',
      error: 'Failed to create test pool: ' + error.message,
      tests: safeTests,
      questionTypes
    });
  }
};

// Delete test pool
exports.deleteTestPool = async (req, res) => {
  try {
    const { poolId } = req.params;
    
    const result = await TestPool.findByIdAndDelete(poolId);
    
    if (!result) {
      return res.status(404).json({
        success: false,
        message: 'Test pool not found'
      });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Delete test pool error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete test pool: ' + error.message
    });
  }
};

// Generate a random test from a pool
exports.generateRandomTest = async (req, res) => {
  try {
    const { poolId } = req.params;
    
    const randomTest = await TestPool.getRandomTest(poolId);
    
    if (!randomTest) {
      return res.status(404).render('error', {
        title: 'Error',
        message: 'No tests found in this pool'
      });
    }

    res.redirect(`/admin/tests/${randomTest._id}`);
  } catch (error) {
    console.error('Generate random test error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to generate random test: ' + error.message
    });
  }
};

// Edit test pool form
exports.getEditTestPoolForm = async (req, res) => {
  try {
    const { poolId } = req.params;
    
    const pool = await TestPool.findById(poolId)
      .populate('tests');
    
    if (!pool) {
      return res.status(404).render('error', {
        title: 'Error',
        message: 'Test pool not found'
      });
    }

    const allTests = await Test.find({ isPublished: true })
      .sort({ difficulty: 1, createdAt: 1 })
      .select('title difficulty');

    res.render('admin/pools/edit', {
      title: 'Edit Test Pool',
      pool,
      allTests,
      difficultyLevels: ['easy', 'medium', 'hard'],
      questionTypes: [
        { id: 'multiple_choice', name: 'Multiple Choice' },
        { id: 'sentence_completion', name: 'Sentence Completion' },
        { id: 'matching', name: 'Matching' },
        { id: 'form_completion', name: 'Form/Table Completion' }
      ]
    });
  } catch (error) {
    console.error('Edit test pool form error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to load test pool: ' + error.message
    });
  }
};

// Update test pool
exports.updateTestPool = async (req, res) => {
  try {
    const { poolId } = req.params;
    const { 
      name, 
      description,
      testIds, 
      difficulty, 
      questionTypes,
      tags,
      minScore,
      maxScore,
      isActive
    } = req.body;

    const criteria = {};
    
    if (difficulty) {
      criteria.difficulty = difficulty;
    }
    
    if (questionTypes && questionTypes.length > 0) {
      criteria.questionTypes = Array.isArray(questionTypes) ? questionTypes : [questionTypes];
    }
    
    if (tags) {
      criteria.tags = tags.split(',').map(tag => tag.trim());
    }
    
    if (minScore) {
      criteria.minScore = parseInt(minScore);
    }
    
    if (maxScore) {
      criteria.maxScore = parseInt(maxScore);
    }

    const pool = await TestPool.findByIdAndUpdate(
      poolId,
      {
        name,
        description,
        tests: Array.isArray(testIds) ? testIds : testIds ? [testIds] : [],
        criteria,
        isActive: isActive === 'true'
      },
      { new: true, runValidators: true }
    );

    if (!pool) {
      return res.status(404).render('error', {
        title: 'Error',
        message: 'Test pool not found'
      });
    }

    res.redirect('/admin/pools');
  } catch (error) {
    console.error('Update test pool error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to update test pool: ' + error.message
    });
  }
};

// ===== STATISTICS AND REPORTS =====

// Get test statistics
exports.getTestStatistics = async (req, res) => {
  try {
    const tests = await Test.find()
      .sort({ createdAt: 1 });
    
    const testStats = [];
    for (const test of tests) {
      const attempts = await UserAttempt.find({
        testId: test._id,
        status: 'completed'
      });

      if (attempts.length > 0) {
        const avgScore = attempts.reduce((sum, att) => sum + att.score, 0) / attempts.length;
        const avgPercentage = avgScore / test.totalScore * 100;
        const highestScore = Math.max(...attempts.map(att => att.score));
        const lowestScore = Math.min(...attempts.map(att => att.score));
        const avgTime = attempts.reduce((sum, att) => sum + att.totalTime, 0) / attempts.length;

        testStats.push({
          test,
          attemptCount: attempts.length,
          avgScore: Math.round(avgScore * 10) / 10,
          avgPercentage: Math.round(avgPercentage * 10) / 10,
          highestScore,
          lowestScore,
          avgTime: Math.round(avgTime)
        });
      } else {
        testStats.push({
          test,
          attemptCount: 0,
          avgScore: 0,
          avgPercentage: 0,
          highestScore: 0,
          lowestScore: 0,
          avgTime: 0
        });
      }
    }

    res.render('admin/statistics/tests', {
      title: 'Test Statistics',
      testStats
    });
  } catch (error) {
    console.error('Test statistics error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to load test statistics: ' + error.message
    });
  }
};

// Get user statistics
exports.getUserStatistics = async (req, res) => {
  try {
    const users = await User.find({ role: 'user' })
      .sort({ username: 1 });

    const userStats = [];
    for (const user of users) {
      const attempts = await UserAttempt.find({
        userId: user._id,
        status: 'completed'
      }).populate('testId', 'title totalScore');

      if (attempts.length > 0) {
        const avgPercentage = attempts.reduce((sum, att) => 
          sum + (att.score / att.testId.totalScore * 100), 0
        ) / attempts.length;
        
        const bestAttempt = attempts.reduce((best, att) => {
          const attPercentage = att.score / att.testId.totalScore * 100;
          return attPercentage > (best ? (best.score / best.testId.totalScore * 100) : 0) 
            ? att 
            : best;
        }, null);

        userStats.push({
          user,
          attemptCount: attempts.length,
          avgPercentage: Math.round(avgPercentage * 10) / 10,
          bestAttempt: bestAttempt ? {
            test: bestAttempt.testId.title,
            score: bestAttempt.score,
            maxScore: bestAttempt.testId.totalScore,
            percentage: Math.round(bestAttempt.score / bestAttempt.testId.totalScore * 1000) / 10
          } : null
        });
      } else {
        userStats.push({
          user,
          attemptCount: 0,
          avgPercentage: 0,
          bestAttempt: null
        });
      }
    }

    res.render('admin/statistics/users', {
      title: 'User Statistics',
      userStats
    });
  } catch (error) {
    console.error('User statistics error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to load user statistics: ' + error.message
    });
  }
};

// Controller để xử lý trang preview test
exports.previewTest = async (req, res) => {
  try {
    const { testId } = req.params;
    
    // Tìm bài kiểm tra và populate dữ liệu liên quan
    const test = await Test.findById(testId)
      .populate({
        path: 'passages.passageId',
        model: 'ListeningPassage'
      })
      .populate({
        path: 'passages.questions',
        model: 'Question'
      });
    
    if (!test) {
      return res.status(404).render('error', {
        title: 'Lỗi',
        message: 'Không tìm thấy bài kiểm tra'
      });
    }
    
    res.render('admin/tests/preview', {
      title: `Xem trước: ${test.title}`,
      test
    });
  } catch (error) {
    console.error('Preview test error:', error);
    res.status(500).render('error', {
      title: 'Lỗi',
      message: 'Không thể tải xem trước bài kiểm tra: ' + error.message
    });
  }
};