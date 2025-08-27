const Test = require('../models/Test');
const ListeningPassage = require('../models/ListeningPassage');
const Question = require('../models/Question');
const UserAttempt = require('../models/UserAttempt');
const mongoose = require('mongoose');
const { convertToIELTSScore, getIELTSDescription } = require('../utils/scoreConverter');

// User dashboard
exports.getDashboard = async (req, res) => {
  try {
    // Get recent user attempts with test title
    const recentAttemptsRaw = await UserAttempt.find({ 
      userId: req.session.user.id,
      status: 'completed'
    })
    .sort({ completedAt: -1 })
    .limit(10) // Lấy nhiều hơn để lọc những cái có testId null
    .populate('testId', 'title');

    // Lọc ra những attempts có testId hợp lệ và chỉ lấy 5 cái
    const recentAttempts = recentAttemptsRaw
      .filter(attempt => attempt.testId !== null)
      .slice(0, 5);

    // Get available test statistics
    const testStats = await Test.aggregate([
      { $match: { isPublished: true } },
      { $group: { 
        _id: '$difficulty', 
        count: { $sum: 1 } 
      }},
      { $sort: { _id: 1 } }
    ]);

    // Calculate user progress
    const totalCompletedTests = await UserAttempt.countDocuments({
      userId: req.session.user.id,
      status: 'completed'
    });

    const averageScore = await UserAttempt.aggregate([
      { 
        $match: { 
          userId: mongoose.Types.ObjectId(req.session.user.id),
          status: 'completed'
        } 
      },
      { 
        $group: { 
          _id: null, 
          avgScore: { $avg: { $divide: ["$score", "$maxScore"] } }
        } 
      }
    ]);

    const avgPercentage = averageScore.length > 0 
      ? Math.round(averageScore[0].avgScore * 100) 
      : 0;

    res.render('user/dashboard', {
      title: 'Dashboard',
      user: req.session.user,
      recentAttempts,
      testStats,
      stats: {
        totalCompleted: totalCompletedTests,
        averageScore: avgPercentage
      }
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to load dashboard'
    });
  }
};

// Get all available tests
exports.getTests = async (req, res) => {
  try {
    const difficulty = req.query.difficulty;
    
    // Build query based on filters
    const query = { isPublished: true };
    if (difficulty) {
      query.difficulty = difficulty;
    }
    
    const tests = await Test.find(query)
      .sort({ difficulty: 1, createdAt: -1 })
      .select('title difficulty timeLimit totalScore');

    res.render('user/tests', {
      title: 'Available Tests',
      tests,
      difficulty
    });
  } catch (error) {
    console.error('Get tests error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to load tests'
    });
  }
};

// Start a test
exports.startTest = async (req, res) => {
  try {
    const { testId } = req.params;

    // Validate testId
    if (!mongoose.Types.ObjectId.isValid(testId)) {
      return res.status(400).render('error', {
        title: 'Error',
        message: 'Invalid test ID'
      });
    }

    // Find test
    const test = await Test.findOne({
      _id: testId,
      isPublished: true
    });

    if (!test) {
      return res.status(404).render('error', {
        title: 'Error',
        message: 'Test not found'
      });
    }

    // Check if user already has an in-progress attempt for this test
    const existingAttempt = await UserAttempt.findOne({
      userId: req.session.user.id,
      testId: test._id,
      status: 'in_progress'
    });

    if (existingAttempt) {
      // Continue existing attempt
      return res.redirect(`/user/test/${test._id}/attempt/${existingAttempt._id}`);
    }

    // Create a new attempt
    const allQuestions = [];
    
    // Load all questions for this test
    for (const passage of test.passages) {
      const questions = await Question.find({
        _id: { $in: passage.questions }
      });
      
      allQuestions.push(...questions);
    }
    
    // Create answers array for all questions
    const answers = allQuestions.map(question => ({
      questionId: question._id,
      userAnswer: null,
      isCorrect: false,
      score: 0
    }));

    const userAttempt = new UserAttempt({
      userId: req.session.user.id,
      testId: test._id,
      startTime: new Date(),
      maxScore: test.totalScore,
      answers,
      status: 'in_progress'
    });

    await userAttempt.save();

    // Redirect to the test page
    res.redirect(`/user/test/${test._id}/attempt/${userAttempt._id}`);
  } catch (error) {
    console.error('Start test error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to start test: ' + error.message
    });
  }
};

// Get test attempt page
exports.getTestAttempt = async (req, res) => {
  try {
    const { testId, attemptId } = req.params;
    const passageIndex = parseInt(req.query.passage) || 0;

    // Find user attempt
    const userAttempt = await UserAttempt.findOne({
      _id: attemptId,
      testId,
      userId: req.session.user.id
    });

    if (!userAttempt) {
      return res.status(404).render('error', {
        title: 'Error',
        message: 'Test attempt not found'
      });
    }

    // Check if test is already completed
    if (userAttempt.status === 'completed') {
      return res.redirect(`/user/test-results/${attemptId}`);
    }

    // Find test and populate passages and questions
    const test = await Test.findById(testId)
      .populate({
        path: 'passages.passageId',
        model: 'ListeningPassage'
      })
      .populate({
        path: 'passages.questions',
        model: 'Question',
        options: { sort: { order: 1 } }
      });

    if (!test) {
      return res.status(404).render('error', {
        title: 'Error',
        message: 'Test not found'
      });
    }

    // Calculate time remaining
    const startTime = userAttempt.startTime;
    const timeLimit = test.timeLimit * 60 * 1000; // Convert minutes to milliseconds
    const now = new Date();
    const timeElapsed = now - startTime;
    const timeRemaining = Math.max(0, timeLimit - timeElapsed);

    // Check if time is up
    if (timeRemaining <= 0 && userAttempt.status !== 'completed') {
      // Time's up, submit the test automatically
      return await exports.submitTest(req, res);
    }

    // Get current passage
    console.log(` Validation: passageIndex=${passageIndex}, test.passages.length=${test.passages.length}`);
    if (passageIndex >= test.passages.length || passageIndex < 0) {
      console.log(` Invalid passage index: ${passageIndex} (max: ${test.passages.length - 1})`);
      return res.status(400).render('error', {
        title: 'Error',
        message: `Invalid passage index: ${passageIndex}. Test has ${test.passages.length} passages.`
      });
    }
    console.log(` Valid passage index: ${passageIndex}`);

    const currentPassage = test.passages[passageIndex];
    
    // Determine previous and next passage indices
    const prevPassage = passageIndex > 0 ? passageIndex - 1 : null;
    const nextPassage = passageIndex < test.passages.length - 1 ? passageIndex + 1 : null;

    // Get user answers for the current questions
    const questionIds = currentPassage.questions.map(q => q._id.toString());
    const userAnswers = {};
    
    userAttempt.answers.forEach(answer => {
      if (questionIds.includes(answer.questionId.toString())) {
        userAnswers[answer.questionId.toString()] = answer.userAnswer;
      }
    });

    res.render('user/test-attempt', {
      title: test.title,
      test,
      userAttempt,
      currentPassage,
      passageIndex,
      prevPassage,
      nextPassage,
      userAnswers,
      timeRemaining,
      timeLimit: test.timeLimit
    });
  } catch (error) {
    console.error('Get test attempt error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to load test: ' + error.message
    });
  }
};

// Save answer for a question
exports.saveAnswer = async (req, res) => {
  try {
    const { attemptId, questionId } = req.params;
    const { answer } = req.body;

    // Validate IDs
    if (!mongoose.Types.ObjectId.isValid(attemptId) || !mongoose.Types.ObjectId.isValid(questionId)) {
      return res.status(400).json({ success: false, message: 'Invalid IDs' });
    }

    // Find the user attempt
    const userAttempt = await UserAttempt.findOne({
      _id: attemptId,
      userId: req.session.user.id,
      status: 'in_progress'
    });

    if (!userAttempt) {
      return res.status(404).json({ 
        success: false, 
        message: 'Test attempt not found or already completed' 
      });
    }

    // Find the answer index in the attempt
    const answerIndex = userAttempt.answers.findIndex(a => 
      a.questionId.toString() === questionId
    );

    if (answerIndex === -1) {
      return res.status(404).json({ 
        success: false, 
        message: 'Question not found in attempt' 
      });
    }

    // Update the answer
    userAttempt.answers[answerIndex].userAnswer = answer;

    // Save the updated attempt
    await userAttempt.save();

    res.json({ success: true });
  } catch (error) {
    console.error('Save answer error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to save answer: ' + error.message 
    });
  }
};

// Submit test
exports.submitTest = async (req, res) => {
  try {
    const { attemptId } = req.params;

    // Find the user attempt
    const userAttempt = await UserAttempt.findOne({
      _id: attemptId,
      userId: req.session.user.id,
      status: 'in_progress'
    });

    if (!userAttempt) {
      return res.status(404).render('error', {
        title: 'Error',
        message: 'Test attempt not found or already completed'
      });
    }

    // Finalize the attempt (calculate score, set status to completed)
    await userAttempt.finalize();
    await userAttempt.save();

    // Redirect to results page
    res.redirect(`/user/test-results/${attemptId}`);
  } catch (error) {
    console.error('Submit test error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to submit test: ' + error.message
    });
  }
};

// Get test results
exports.getTestResults = async (req, res) => {
  try {
    const { attemptId } = req.params;

    // Find the user attempt
    const userAttempt = await UserAttempt.findOne({
      _id: attemptId,
      userId: req.session.user.id,
      status: 'completed'
    })
    .populate('testId');

    if (!userAttempt) {
      return res.status(404).render('error', {
        title: 'Error',
        message: 'Test result not found'
      });
    }

    // Get test details with passages and questions
    const test = await Test.findById(userAttempt.testId._id)
      .populate({
        path: 'passages.passageId',
        model: 'ListeningPassage'
      })
      .populate({
        path: 'passages.questions',
        model: 'Question',
        options: { sort: { order: 1 } }
      });

    // Get all questions in this attempt
    const questionIds = userAttempt.answers.map(answer => answer.questionId);
    const questions = await Question.find({
      _id: { $in: questionIds }
    });

    // Create a map of question info for rendering
    const questionMap = {};
    questions.forEach(question => {
      questionMap[question._id.toString()] = question;
    });

    // Create a map of user answers for rendering
    const userAnswers = {};
    userAttempt.answers.forEach(answer => {
      userAnswers[answer.questionId.toString()] = {
        userAnswer: answer.userAnswer,
        isCorrect: answer.isCorrect,
        score: answer.score
      };
    });

    // Calculate statistics
    const totalQuestions = userAttempt.answers.length;
    const correctAnswers = userAttempt.answers.filter(a => a.isCorrect).length;
    const percentageScore = (userAttempt.score / userAttempt.maxScore) * 100;
    
    // Calculate IELTS score based on actual score, not just correct count
    const scoreOn40Scale = userAttempt.maxScore > 0 ? Math.round((userAttempt.score / userAttempt.maxScore) * 40) : 0;
    const ieltsScore = convertToIELTSScore(scoreOn40Scale);
    const ieltsDescription = getIELTSDescription(ieltsScore) || {
      description: 'Chưa có đánh giá',
      color: 'text-gray-600',
      bgColor: 'bg-gray-100'
    };
    
    // TEMPORARY DEBUG - Remove after testing
    console.log('🎯 FINAL IELTS: Band', ieltsScore, '→', ieltsDescription.description);
    
    // Calculate scores by question type
    const scoresByType = {};
    let totalByType = {};
    
    questions.forEach(question => {
      const answer = userAttempt.answers.find(a => 
        a.questionId.toString() === question._id.toString()
      );
      
      if (!scoresByType[question.questionType]) {
        scoresByType[question.questionType] = 0;
        totalByType[question.questionType] = 0;
      }
      
      if (answer && answer.isCorrect) {
        scoresByType[question.questionType] += answer.score;
      }
      
      totalByType[question.questionType] += question.score;
    });
    
    // Convert to percentages
    Object.keys(scoresByType).forEach(type => {
      scoresByType[type] = totalByType[type] > 0 
        ? Math.round((scoresByType[type] / totalByType[type]) * 100) 
        : 0;
    });

    res.render('user/test-results', {
      title: 'Test Results',
      userAttempt,
      test,
      questionMap,
      userAnswers,
      stats: {
        totalQuestions,
        correctAnswers,
        percentageScore: Math.round(percentageScore * 10) / 10,
        totalTime: userAttempt.totalTime,
        scoresByType,
        ieltsScore,
        ieltsDescription
      }
    });
  } catch (error) {
    console.error('Get test results error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to load test results: ' + error.message
    });
  }
};

// Get user history
exports.getHistory = async (req, res) => {
  console.log('getHistory function called');
  try {
    // Kiểm tra xem người dùng đã đăng nhập chưa
    if (!req.session.user) {
      console.log('User not logged in, redirecting to login');
      return res.redirect('/auth/login?redirect=/user/history');
    }
    
    console.log('User is logged in:', req.session.user.id);
    
    // Lấy ID người dùng từ session
    const userId = req.session.user.id;
    
    // Tìm tất cả các lần làm bài của người dùng này
    const attempts = await UserAttempt.find({ userId: userId })
      .populate('testId', 'title timeLimit totalScore')
      .sort({ createdAt: -1 });
    
    res.render('user/history', {
      title: 'Lịch sử luyện tập',
      user: req.session.user,
      attempts: attempts || [] // Đảm bảo attempts luôn được định nghĩa
    });
  } catch (error) {
    console.error('Get history error:', error);
    res.status(500).render('error', {
      title: 'Lỗi',
      message: 'Không thể tải lịch sử luyện tập: ' + error.message
    });
  }
};

// Thêm các hàm xử lý cho người dùng không đăng nhập
exports.getPracticeTests = async (req, res) => {
  try {
    // Lấy filter từ query parameters
    const questionTypeFilter = req.query.questionType || 'all';
    
    // Pagination logic
    const testsPerPage = 3;
    const currentPage = parseInt(req.query.page) || 1;
    
    // Xây dựng query để lọc tests
    let testQuery = { isPublished: true };
    
    // Nếu có filter theo question type, ta sẽ lọc sau khi populate
    const allTests = await Test.find(testQuery)
      .sort({ createdAt: 1 })
      .populate({
        path: 'passages.passageId',
        select: 'title'
      });

    // Lấy thông tin question types cho mỗi test
    const testsWithQuestionTypes = await Promise.all(allTests.map(async (test) => {
      // Lấy tất cả question IDs từ test
      const allQuestionIds = [];
      for (const passage of test.passages) {
        if (passage.questions && passage.questions.length > 0) {
          allQuestionIds.push(...passage.questions);
        }
      }
      
      // Lấy question types từ database
      const questionTypes = await Question.aggregate([
        { $match: { _id: { $in: allQuestionIds } } },
        { $group: { _id: '$questionType', count: { $sum: 1 } } }
      ]);
      
      const questionTypeStats = questionTypes.reduce((stats, type) => {
        stats[type._id] = type.count;
        return stats;
      }, {});
      
      return {
        ...test.toObject(),
        questionTypes: questionTypes.map(qt => qt._id),
        questionTypeStats
      };
    }));

    // Lọc tests theo question type nếu cần (lọc tuyệt đối)
    let filteredTests = testsWithQuestionTypes;
    if (questionTypeFilter !== 'all') {
      filteredTests = testsWithQuestionTypes.filter(test => {
        // Lọc tuyệt đối: test chỉ có duy nhất 1 loại câu hỏi được chọn
        return test.questionTypes.length === 1 && test.questionTypes[0] === questionTypeFilter;
      });
    }

    // Pagination cho filtered tests
    const totalTests = filteredTests.length;
    const totalPages = Math.ceil(totalTests / testsPerPage);
    const startIndex = (currentPage - 1) * testsPerPage;
    const endIndex = Math.min(startIndex + testsPerPage, totalTests);
    
    const paginatedTests = filteredTests.slice(startIndex, startIndex + testsPerPage);

    // Định nghĩa các loại câu hỏi có sẵn
    const availableQuestionTypes = [
      { id: 'all', name: 'All', nameEn: 'All' },
      { id: 'multiple_choice', name: 'Multiple Choice', nameEn: 'Multiple Choice' },
      { id: 'multiple_answer', name: 'Multiple Answer', nameEn: 'Multiple Answer' },
      { id: 'sentence_completion', name: 'Sentence Completion', nameEn: 'Sentence Completion' },
      { id: 'matching', name: 'Matching', nameEn: 'Matching' },
      { id: 'form_completion', name: 'Form Completion', nameEn: 'Form Completion' },
      { id: 'map_plan_labeling', name: 'Map & Plan Labeling', nameEn: 'Map & Plan Labeling' }
    ];

    res.render('user/practice-tests', {
      title: 'Practice Tests',
      tests: paginatedTests,
      questionTypeFilter,
      availableQuestionTypes,
      pagination: {
        currentPage,
        totalPages,
        totalTests,
        testsPerPage,
        startIndex,
        endIndex,
        hasNextPage: currentPage < totalPages,
        hasPrevPage: currentPage > 1
      }
    });
  } catch (error) {
    console.error('Get practice tests error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Failed to load practice tests'
    });
  }
};

exports.startPracticeTest = async (req, res) => {
  try {
    console.log('🎯 startPracticeTest called');
    const { testId } = req.params;
    // Get time limit preference from query parameters if exists
    const preferredTimeLimit = req.query.timeLimit ? parseInt(req.query.timeLimit, 10) : null;
    // Get current passage index from query parameters (default to 0)
    const passageIndex = parseInt(req.query.passage) || 0;
    
    // Tìm bài kiểm tra
    const test = await Test.findById(testId)
      .populate({
        path: 'passages',
        populate: [
          { path: 'passageId' },
          { path: 'questions' }
        ]
      });
    
    if (!test) {
      return res.status(404).render('error', {
        title: 'Error',
        message: 'Không tìm thấy bài kiểm tra'
      });
    }
    
    // Kiểm tra xem người dùng đã đăng nhập và có tiến độ lưu trước đó không
    let savedProgress = null;
    let timeLimit = test.timeLimit; // Default time limit
    
    if (req.user) {
      // Tìm tiến độ đã lưu trong cơ sở dữ liệu
      const userAttempt = await UserAttempt.findOne({
        userId: req.user._id,
        testId: testId,
        status: 'in_progress'
      });
      
      if (userAttempt) {
        savedProgress = {
          answers: {},
          timeRemaining: userAttempt.timeLimit > 0 ? userAttempt.timeLimit * 60 - Math.floor((new Date() - userAttempt.startTime) / 1000) : null
        };
        
        // Load saved time limit if exists
        if (userAttempt.timeLimit !== undefined) {
          timeLimit = userAttempt.timeLimit;
        }
        
        // Chuyển đổi định dạng câu trả lời
        userAttempt.answers.forEach(answer => {
          savedProgress.answers[`question_${answer.questionId}`] = answer.userAnswer;
        });
      }
    } else if (req.session.practiceProgress && req.session.practiceProgress[testId]) {
      // Lấy tiến độ từ session cho người dùng không đăng nhập
      savedProgress = req.session.practiceProgress[testId];
      
      // Load saved time limit if exists
      if (savedProgress.timeLimit !== undefined) {
        timeLimit = savedProgress.timeLimit;
      }
      
      // Kiểm tra xem tiến độ có quá cũ không (ví dụ: lưu hơn 1 ngày)
      const lastUpdated = new Date(savedProgress.lastUpdated);
      const oneDayAgo = new Date();
      oneDayAgo.setDate(oneDayAgo.getDate() - 1);
      
      if (lastUpdated < oneDayAgo) {
        // Nếu quá cũ, xóa tiến độ
        delete req.session.practiceProgress[testId];
        savedProgress = null;
      }
    }
    
    // Override time limit with preferred time limit if provided
    if (preferredTimeLimit !== null) {
      timeLimit = preferredTimeLimit;
    }
    
    // Validate passage index
    console.log(`📋 Validation: passageIndex=${passageIndex}, test.passages.length=${test.passages.length}`);
    if (passageIndex >= test.passages.length || passageIndex < 0) {
      console.log(`❌ Invalid passage index: ${passageIndex} (max: ${test.passages.length - 1})`);
      return res.status(400).render('error', {
        title: 'Error',
        message: `Invalid passage index: ${passageIndex}. Test has ${test.passages.length} passages.`
      });
    }
    console.log(`✅ Valid passage index: ${passageIndex}`);

    // Chuẩn bị dữ liệu cho view - hiển thị tất cả câu hỏi
    const currentPassage = test.passages[passageIndex];
    
    // Get all questions with passage info for the entire test
    const allQuestions = [];
    const questionsWithPassageInfo = [];
    
    test.passages.forEach((passage, pIndex) => {
      passage.questions.forEach((question, qIndex) => {
        // Add to all questions for form submission
        allQuestions.push(question);
        
        // Add passage info to question for display
        const questionWithPassage = {
          ...question.toObject(),
          passageIndex: pIndex,
          passageTitle: passage.passageId.title,
          passageAudioUrl: passage.passageId.audioUrl,
          questionIndexInPassage: qIndex,
          globalQuestionIndex: allQuestions.length - 1
        };
        questionsWithPassageInfo.push(questionWithPassage);
      });
    });
    
    // Calculate passage navigation (still useful for audio control)
    const passageNavigation = {
      current: passageIndex,
      total: test.passages.length,
      hasPrevious: passageIndex > 0,
      hasNext: passageIndex < test.passages.length - 1,
      previousIndex: passageIndex > 0 ? passageIndex - 1 : null,
      nextIndex: passageIndex < test.passages.length - 1 ? passageIndex + 1 : null
    };
    
    console.log('questionsWithPassageInfo length:', questionsWithPassageInfo.length);
    console.log('First question passage info:', questionsWithPassageInfo[0]?.passageTitle);
    console.log('passageNavigation:', JSON.stringify(passageNavigation, null, 2));
    console.log('Current URL params - testId:', testId, 'passageIndex:', passageIndex);
    
    res.render('user/practice-attempt', {
      title: `Luyện tập: ${test.title}`,
      test,
      currentPassage,
      questions: allQuestions, // All questions for form submission
      questionsWithPassageInfo, // All questions with passage info for display
      passageNavigation,
      timeLimit,
      savedProgress,
      user: req.session.user
    });
  } catch (error) {
    console.error('Start practice test error:', error);
    res.status(500).render('error', {
      title: 'Error',
      message: 'Lỗi khi bắt đầu bài luyện tập: ' + error.message
    });
  }
};

exports.submitPracticeTest = async (req, res) => {
  try {
    const { testId, answers, timeSpent } = req.body;
    
    // Thêm log để kiểm tra
    console.log('Received answers:', JSON.stringify(answers, null, 2));
    
    // Kiểm tra xem có câu trả lời nào không
    if (!answers || Object.keys(answers).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Không có câu trả lời nào được gửi'
      });
    }
    
    // Xử lý các câu hỏi multiple_answer trước
    const processedAnswers = { ...answers };
    const multipleAnswerKeys = Object.keys(answers).filter(key => key.includes('_option['));
    
    // Nhóm các câu trả lời multiple_answer theo questionId
    const multipleAnswerGroups = {};
    multipleAnswerKeys.forEach(key => {
      const matches = key.match(/^(question_)?([^_]+)_option\[\d+\]$/);
      if (matches && matches.length >= 3) {
        const questionId = matches[2];
        if (!multipleAnswerGroups[questionId]) {
          multipleAnswerGroups[questionId] = [];
        }
        multipleAnswerGroups[questionId].push(answers[key]);
      }
    });
    
    // Thêm các câu trả lời đã xử lý vào processedAnswers
    Object.entries(multipleAnswerGroups).forEach(([questionId, selectedOptions]) => {
      processedAnswers[questionId] = selectedOptions;
    });
    
    // Thêm xử lý cho form_completion
    const formCompletionKeys = Object.keys(answers).filter(key => key.includes('_field_'));
    const formCompletionGroups = {};
    
    formCompletionKeys.forEach(key => {
      const matches = key.match(/^(question_)?([^_]+)_field_(\d+)$/);
      if (matches && matches.length >= 4) {
        const questionId = matches[2];
        const fieldId = `field_${matches[3]}`;
        
        if (!formCompletionGroups[questionId]) {
          formCompletionGroups[questionId] = {};
        }
        
        formCompletionGroups[questionId][fieldId] = answers[key];
      }
    });
    
    // Thêm các câu trả lời form_completion đã xử lý vào processedAnswers
    Object.entries(formCompletionGroups).forEach(([questionId, fieldAnswers]) => {
      processedAnswers[questionId] = fieldAnswers;
    });
    
    // Thêm xử lý cho map_plan_labeling
    const mapPlanLabelingKeys = Object.keys(answers).filter(key => key.includes('_label_'));
    const mapPlanLabelingGroups = {};
    
    mapPlanLabelingKeys.forEach(key => {
      const matches = key.match(/^(question_)?([^_]+)_label_(\d+)$/);
      if (matches && matches.length >= 4) {
        const questionId = matches[2];
        const fieldId = `label_${matches[3]}`;
        
        if (!mapPlanLabelingGroups[questionId]) {
          mapPlanLabelingGroups[questionId] = {};
        }
        
        mapPlanLabelingGroups[questionId][fieldId] = answers[key];
      }
    });
    
    // Thêm các câu trả lời map_plan_labeling đã xử lý vào processedAnswers
    Object.entries(mapPlanLabelingGroups).forEach(([questionId, fieldAnswers]) => {
      processedAnswers[questionId] = fieldAnswers;
    });
    
    // Tìm bài kiểm tra
    const test = await Test.findById(testId)
      .populate({
        path: 'passages',
        populate: {
          path: 'questions'
        }
      });
    
    if (!test) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy bài kiểm tra'
      });
    }
    
    // Tạo mảng kết quả
    const results = [];
    
    // Duyệt qua tất cả các đoạn văn và câu hỏi
    test.passages.forEach(passage => {
      passage.questions.forEach(question => {
        const questionId = question._id.toString();
        let userAnswer = processedAnswers[questionId];
    
        // Kiểm tra xem có câu trả lời cho câu hỏi này không
        if (userAnswer === undefined) {
          console.log(`No answer for question ${questionId}`);
          results.push({
            questionId,
            questionType: question.questionType,
            userAnswer: null,
            isCorrect: false,
            score: 0,
            possibleScore: question.score || 1
          });
          return; // Skip to next question
        }
        
        // Xử lý câu trả lời tùy theo loại câu hỏi
        let isCorrect = false;
      
        switch (question.questionType) {
          case 'multiple_choice':
            // In ra thông tin chi tiết để debug
            console.log(`Multiple choice question ${questionId}:`);
            console.log(`- Question:`, question);
            console.log(`- Correct answer type:`, typeof question.correctAnswer);
            console.log(`- Correct answer:`, question.correctAnswer);
            console.log(`- User answer type:`, typeof userAnswer);
            console.log(`- User answer:`, userAnswer);
            
            // Kiểm tra xem đáp án đúng có phải là chỉ số (index) không
            if (typeof question.correctAnswer === 'number') {
              // Nếu đáp án đúng là chỉ số, kiểm tra xem người dùng có gửi giá trị không
              if (typeof userAnswer === 'string') {
                // Tìm chỉ số của lựa chọn trong mảng options
                const userAnswerIndex = question.options.findIndex(
                  option => option.trim().toUpperCase() === userAnswer.trim().toUpperCase()
                );
                isCorrect = userAnswerIndex === question.correctAnswer;
              } else if (typeof userAnswer === 'number') {
                // Nếu người dùng cũng gửi chỉ số, so sánh trực tiếp
                isCorrect = userAnswer === question.correctAnswer;
              }
            } else {
              // Nếu đáp án đúng không phải là chỉ số, so sánh trực tiếp
              if (typeof question.correctAnswer === 'string' && typeof userAnswer === 'string') {
                isCorrect = userAnswer.trim().toUpperCase() === question.correctAnswer.trim().toUpperCase();
              } else {
                isCorrect = userAnswer === question.correctAnswer;
              }
            }
            
            console.log(`- Is correct: ${isCorrect}`);
            break;
          case 'multiple_answer':
            // In ra thông tin chi tiết để debug
            console.log(`Multiple answer question ${questionId}:`);
            console.log(`- Question:`, question);
            console.log(`- Correct answers type:`, Array.isArray(question.correctAnswers) ? 'array' : typeof question.correctAnswers);
            console.log(`- Correct answers:`, question.correctAnswers);
            console.log(`- User answer type:`, Array.isArray(userAnswer) ? 'array' : typeof userAnswer);
            console.log(`- User answer:`, userAnswer);
            
            // Xác định đáp án đúng (ưu tiên correctAnswer nếu correctAnswers rỗng)
            let correctAnswersArray = question.correctAnswers;
            if (!correctAnswersArray || correctAnswersArray.length === 0) {
              if (Array.isArray(question.correctAnswer)) {
                correctAnswersArray = question.correctAnswer;
                console.log(`- Using correctAnswer as correctAnswers:`, correctAnswersArray);
              }
            }
            
            // Kiểm tra xem đáp án đúng có phải là mảng chỉ số không
            if (Array.isArray(correctAnswersArray) && correctAnswersArray.length > 0 && 
                typeof correctAnswersArray[0] === 'number') {
              // Đáp án đúng là mảng chỉ số
              if (Array.isArray(userAnswer)) {
                // Kiểm tra xem người dùng có gửi mảng giá trị không
                if (typeof userAnswer[0] === 'string') {
                  // Chuyển đổi mảng giá trị thành mảng chỉ số
                  const userAnswerIndices = userAnswer.map(ans => 
                    question.options.findIndex(option => 
                      option.trim().toUpperCase() === ans.trim().toUpperCase()
                    )
                  ).filter(index => index !== -1);
                  
                  // Sắp xếp mảng để so sánh
                  const sortedUserIndices = [...userAnswerIndices].sort();
                  const sortedCorrectIndices = [...correctAnswersArray].sort();
              
                  // So sánh mảng chỉ số
                  isCorrect = sortedUserIndices.length === sortedCorrectIndices.length &&
                    sortedUserIndices.every((index, i) => index === sortedCorrectIndices[i]);
                         
                  console.log(`- User answer converted to indices:`, userAnswerIndices);
                } else {
                  // Nếu người dùng cũng gửi mảng chỉ số, so sánh trực tiếp
                  const sortedUserIndices = [...userAnswer].sort();
                  const sortedCorrectIndices = [...correctAnswersArray].sort();
                  
                  isCorrect = sortedUserIndices.length === sortedCorrectIndices.length &&
                    sortedUserIndices.every((index, i) => index === sortedCorrectIndices[i]);
                }
              } else {
                isCorrect = false;
              }
            } else {
              // Đáp án đúng không phải là mảng chỉ số, so sánh trực tiếp
              if (Array.isArray(userAnswer) && Array.isArray(correctAnswersArray)) {
                const sortedUserAnswers = [...userAnswer].map(ans => 
                  typeof ans === 'string' ? ans.trim().toUpperCase() : String(ans)
                ).sort();
                
                const sortedCorrectAnswers = [...correctAnswersArray].map(ans => 
                  typeof ans === 'string' ? ans.trim().toUpperCase() : String(ans)
                ).sort();
                
                isCorrect = sortedUserAnswers.length === sortedCorrectAnswers.length &&
                  sortedUserAnswers.every((ans, i) => ans === sortedCorrectAnswers[i]);
              } else {
                isCorrect = false;
              }
            }
            
            console.log(`- Is correct: ${isCorrect}`);
            break;
          case 'sentence_completion':
            // Kiểm tra với danh sách các câu trả lời chấp nhận được
            isCorrect = question.acceptableAnswers.some(answer => {
              const correctAnswer = question.caseSensitive ? answer.trim() : answer.toLowerCase().trim();
              const userAnswerProcessed = question.caseSensitive ? userAnswer.trim() : userAnswer.toLowerCase().trim();
              return correctAnswer === userAnswerProcessed;
            });
            break;
          case 'matching':
            // Xử lý câu hỏi matching
            if (typeof userAnswer === 'object') {
              // Kiểm tra từng cặp khớp
              isCorrect = true;
              
              // Với multipleMatches, correctAnswer có dạng {"0": [0], "1": [0, 1]}
              // Với oneToOne, correctAnswer có dạng {"0": 1, "1": 0}
              for (const [itemAIndex, correctItemB] of Object.entries(question.correctAnswer)) {
                const userItemB = userAnswer[itemAIndex];
                
                // Thêm log để kiểm tra
                console.log(`Matching question ${questionId}, item ${itemAIndex}:`);
                console.log(`- Correct answer:`, correctItemB);
                console.log(`- User answer:`, userItemB);
                
                if (Array.isArray(correctItemB)) {
                  // Multiple matches
                  // Nếu đáp án đúng là mảng rỗng, cho phép userAnswer là undefined hoặc mảng rỗng
                  if (correctItemB.length === 0) {
                    if (userItemB === undefined || (Array.isArray(userItemB) && userItemB.length === 0)) {
                      continue; // Đáp án này đúng, tiếp tục kiểm tra phần tử tiếp theo
                    } else {
                      console.log(`- Expected empty array but got:`, userItemB);
                      isCorrect = false;
                      break;
                    }
                  }
                  
                  // Kiểm tra nếu userItemB không phải là mảng
                  if (!Array.isArray(userItemB)) {
                    console.log(`- User answer is not an array`);
                    isCorrect = false;
                    break;
                  }
                  
                  // Kiểm tra độ dài mảng
                  if (userItemB.length !== correctItemB.length) {
                    console.log(`- Arrays have different lengths: ${userItemB.length} vs ${correctItemB.length}`);
                    isCorrect = false;
                    break;
                  }
                  
                  // Kiểm tra từng phần tử
                  // Sắp xếp mảng để so sánh chính xác
                  const sortedUserItemB = [...userItemB].sort();
                  const sortedCorrectItemB = [...correctItemB].sort();
                  
                  for (let i = 0; i < sortedUserItemB.length; i++) {
                    if (sortedUserItemB[i] !== sortedCorrectItemB[i]) {
                      console.log(`- Arrays differ at index ${i}: ${sortedUserItemB[i]} vs ${sortedCorrectItemB[i]}`);
                      isCorrect = false;
                      break;
                    }
                  }
                } else {
                  // One-to-One hoặc Extra Options
                  if (userItemB !== correctItemB) {
                    console.log(`- Values differ: ${userItemB} vs ${correctItemB}`);
                    isCorrect = false;
                    break;
                  }
                }
              }
            } else {
              console.log(`- User answer is not an object`);
              isCorrect = false;
            }
            break;
          case 'form_completion':
            // Kiểm tra xem userAnswer có phải là object không
            if (userAnswer && typeof userAnswer === 'object' && !Array.isArray(userAnswer)) {
              // Xử lý form_completion với điểm từng phần
              const formResult = checkFormCompletionWithPartialScore(question.correctAnswer, userAnswer, question.caseSensitive, question.formFields, question.score || 1);
              isCorrect = formResult.isCorrect;
              // Ghi đè score với điểm từng phần
              results.push({
                questionId,
                questionType: question.questionType,
                userAnswer,
                isCorrect,
                score: formResult.score,
                possibleScore: question.score || 1,
                correctAnswer: getFormattedCorrectAnswer(question),
                partialScoreDetails: formResult.details
              });
              return; // Skip phần push bên dưới
            } else {
              console.log(`- Form completion answer is not an object:`, userAnswer);
              isCorrect = false;
            }
            break;
          case 'ordering':
            // So sánh thứ tự
            isCorrect = JSON.stringify(userAnswer) === JSON.stringify(question.correctAnswer);
            break;
          case 'map_plan_labeling':
            // Kiểm tra xem userAnswer có phải là object không
            if (userAnswer && typeof userAnswer === 'object' && !Array.isArray(userAnswer)) {
              // Sử dụng phương thức checkAnswer của question model
              isCorrect = question.checkAnswer(userAnswer);
            } else {
              console.log(`- Map plan labeling answer is not an object:`, userAnswer);
              isCorrect = false;
            }
            break;
        }
      
        results.push({
          questionId,
          questionType: question.questionType,
          userAnswer,
          isCorrect,
          score: isCorrect ? (question.score || 1) : 0,
          possibleScore: question.score || 1,
          correctAnswer: getFormattedCorrectAnswer(question)
        });
      });
    });
    
    // Lưu kết quả vào session
    req.session.practiceResults = {
      testId,
      results,
      timeSpent,
      timeLimit: req.body.timeLimit || null
    };
    
    // Thêm log để kiểm tra
    console.log('Results saved to session:', JSON.stringify(results, null, 2));
    console.log('Time limit saved to session:', req.body.timeLimit);
    
    return res.json({
      success: true,
      redirectUrl: '/user/practice/results'
    });
    
  } catch (error) {
    console.error('Submit practice error:', error);
    return res.status(500).json({
      success: false,
      message: 'Lỗi khi xử lý bài làm: ' + error.message
    });
  }
};

// Hàm kiểm tra form completion với điểm từng phần
function checkFormCompletionWithPartialScore(correctAnswer, userAnswer, caseSensitive, formFields, totalScore) {
  console.log('Checking form completion with partial score:');
  console.log('- Correct answer:', correctAnswer);
  console.log('- User answer:', userAnswer);
  console.log('- Total score:', totalScore);
  
  // Nếu không có correctAnswer hoặc userAnswer, trả về 0 điểm
  if (!correctAnswer || !userAnswer) {
    return { isCorrect: false, score: 0, details: [] };
  }
  
  const totalFields = Object.keys(correctAnswer).length;
  const scorePerField = totalScore / totalFields; // Điểm cho mỗi chỗ điền
  
  let correctFields = 0;
  let earnedScore = 0;
  const details = [];
  
  for (const fieldId in correctAnswer) {
    const correctValue = correctAnswer[fieldId];
    const userValue = userAnswer[fieldId];
    
    console.log(`- Field ${fieldId}: correct="${correctValue}", user="${userValue}"`);
    
    let isFieldCorrect = false;
    
    if (userValue !== undefined && userValue !== null && userValue !== '') {
      // Tìm cấu hình field để kiểm tra acceptableAnswers
      const fieldConfig = formFields ? formFields.find(f => f.fieldId === fieldId) : null;
      
      if (fieldConfig && fieldConfig.acceptableAnswers && fieldConfig.acceptableAnswers.length > 0) {
        // Kiểm tra với acceptableAnswers
        isFieldCorrect = fieldConfig.acceptableAnswers.some(acceptable => {
          const correctProcessed = caseSensitive ? acceptable.trim() : acceptable.toLowerCase().trim();
          const userProcessed = caseSensitive ? userValue.trim() : userValue.toLowerCase().trim();
          return correctProcessed === userProcessed;
        });
      } else if (typeof correctValue === 'string' && typeof userValue === 'string') {
        // So sánh chuỗi
        const correctProcessed = caseSensitive ? correctValue.trim() : correctValue.toLowerCase().trim();
        const userProcessed = caseSensitive ? userValue.trim() : userValue.toLowerCase().trim();
        isFieldCorrect = correctProcessed === userProcessed;
      } else {
        // So sánh trực tiếp
        isFieldCorrect = correctValue === userValue;
      }
    }
    
    if (isFieldCorrect) {
      correctFields++;
      earnedScore += scorePerField;
    }
    
    details.push({
      fieldId,
      isCorrect: isFieldCorrect,
      userAnswer: userValue,
      correctAnswer: correctValue,
      scoreEarned: isFieldCorrect ? scorePerField : 0,
      maxScore: scorePerField
    });
    
    console.log(`- Field ${fieldId} result: ${isFieldCorrect ? 'CORRECT' : 'INCORRECT'}, score: ${isFieldCorrect ? scorePerField : 0}`);
  }
  
  // Làm tròn điểm tổng
  earnedScore = Math.round(earnedScore * 100) / 100;
  
  console.log(`- Total: ${correctFields}/${totalFields} correct, score: ${earnedScore}/${totalScore}`);
  
  return {
    isCorrect: correctFields === totalFields,
    score: earnedScore,
    details: details,
    correctFields: correctFields,
    totalFields: totalFields
  };
}

// Thêm route mới để lưu tiến độ cho người dùng đã đăng nhập
exports.savePracticeProgress = async (req, res) => {
  try {
    const { testId } = req.params;
    const { answers, timeRemaining } = req.body;
    
    // Chỉ lưu vào cơ sở dữ liệu nếu người dùng đã đăng nhập
    if (req.user) {
      // Tìm lần thử hiện tại hoặc tạo mới
      let userAttempt = await UserAttempt.findOne({
        userId: req.user._id,
        testId: testId,
        status: 'in_progress'
      });
      
      if (!userAttempt) {
        userAttempt = new UserAttempt({
          userId: req.user._id,
          testId: testId,
          startTime: new Date(),
          status: 'in_progress',
          answers: []
        });
      }
      
      // Cập nhật câu trả lời
      const answerData = [];
      for (const [key, value] of Object.entries(answers)) {
        if (key.startsWith('question_')) {
          const questionId = key.replace('question_', '').split('_')[0];
          answerData.push({
            questionId,
            userAnswer: value,
            isCorrect: false, // Sẽ được tính khi hoàn thành
            score: 0 // Sẽ được tính khi hoàn thành
          });
        }
      }
      
      userAttempt.answers = answerData;
      await userAttempt.save();
    } else {
      // Đối với người dùng không đăng nhập, lưu vào session
      if (!req.session.practiceProgress) {
        req.session.practiceProgress = {};
      }
      
      req.session.practiceProgress[testId] = {
        answers: answers,
        timeRemaining: timeRemaining,
        lastUpdated: new Date()
      };
    }
    
    res.json({
      success: true,
      message: 'Đã lưu tiến độ thành công'
    });
  } catch (error) {
    console.error('Save practice progress error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi khi lưu tiến độ: ' + error.message
    });
  }
};

// Thêm hàm calculateStats
function calculateStats(results, test, timeSpent = 0) {

  
  // Tính tổng điểm đạt được
  const score = results.reduce((total, result) => total + (result.score || 0), 0);
  
  // Tính tổng điểm tối đa
  const maxScore = results.reduce((total, result) => total + (result.possibleScore || 1), 0);
  
  // Tính phần trăm điểm
  const percentageScore = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
  
  // Tính số câu đúng hoàn toàn
  const correctCount = results.filter(result => result.isCorrect).length;
  
  // Tính tổng số câu
  const totalCount = results.length;
  
  // Tính phần trăm câu đúng
  const percentageCorrect = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  
  // Tính độ chính xác
  const accuracy = percentageCorrect;
  
  // Chuyển đổi sang điểm IELTS dựa trên điểm số thực tế
  // Chuyển đổi điểm hiện tại sang thang 40 điểm để áp dụng bảng IELTS
  const scoreOn40Scale = maxScore > 0 ? Math.round((score / maxScore) * 40) : 0;
  
  // TEMPORARY DEBUG - Remove after testing
  console.log('🔄 NEW LOGIC: Score', score, '/', maxScore, '→ Scale40:', scoreOn40Scale);
  
  const ieltsScore = convertToIELTSScore(scoreOn40Scale);
  const ieltsDescription = getIELTSDescription(ieltsScore) || {
    description: 'Chưa có đánh giá',
    color: 'text-gray-600',
    bgColor: 'bg-gray-100'
  };
  

  
  // Tính thống kê theo loại câu hỏi
  const scoresByType = {};
  results.forEach(result => {
    const type = result.questionType;
    if (!scoresByType[type]) {
      scoresByType[type] = { totalScore: 0, maxScore: 0 };
    }
    scoresByType[type].totalScore += result.score || 0;
    scoresByType[type].maxScore += result.possibleScore || 1;
  });
  
  // Chuyển đổi thành phần trăm
  Object.keys(scoresByType).forEach(type => {
    const typeData = scoresByType[type];
    scoresByType[type] = typeData.maxScore > 0 ? 
      Math.round((typeData.totalScore / typeData.maxScore) * 100) : 0;
  });
  
  const finalStats = {
    score: Math.round(score * 100) / 100, // Làm tròn 2 chữ số thập phân
    maxScore,
    percentageScore,
    correctCount,
    totalCount,
    percentageCorrect,
    accuracy,
    totalTime: timeSpent,
    scoresByType,
    ieltsScore,
    ieltsDescription
  };
  

  
  return finalStats;
}

exports.getPracticeResults = async (req, res) => {
  try {
    // Lấy kết quả từ session
    const practiceResults = req.session.practiceResults || {};
    
    // Kiểm tra xem có kết quả không
    if (!practiceResults || !practiceResults.testId) {
      return res.status(404).render('error', { 
        title: 'Lỗi 404',
        message: 'Không tìm thấy kết quả luyện tập',
        error: { status: 404 }
      });
    }
    
    const { testId, results, timeSpent } = practiceResults;
    
    // Thêm log để kiểm tra
    console.log('Time spent from session:', timeSpent);
    
    // Lấy thông tin bài kiểm tra
    const test = await Test.findById(testId)
      .populate({
        path: 'passages',
        populate: {
          path: 'questions'
        }
      });
    
    if (!test) {
      return res.status(404).render('error', { 
        title: 'Lỗi 404',
        message: 'Không tìm thấy bài kiểm tra',
        error: { status: 404 }
      });
    }
    
    // Tính toán thống kê
    const stats = calculateStats(results, test, timeSpent);
    

    
    // Thêm thông tin kết quả vào các câu hỏi
    test.passages.forEach(passage => {
      passage.questions.forEach(question => {
        const result = results.find(r => r.questionId === question._id.toString());
        if (result) {
          question.result = result;
        }
      });
    });
    
    // Kiểm tra xem người dùng có đăng nhập không
    const isTemporary = !req.user;
    
    // Render trang kết quả
    res.render('user/practice-results', {
      test,
      stats,
      isTemporary,
      results: results,
      timeSpent: timeSpent,
      testId: testId,
      user: req.session.user
    });
  } catch (error) {
    console.error('Error getting practice results:', error);
    res.status(500).render('error', { 
      title: 'Lỗi 500',
      message: 'Đã xảy ra lỗi khi lấy kết quả luyện tập: ' + error.message,
      error: { status: 500 }
    });
  }
};

function getFormattedCorrectAnswer(question) {
  switch (question.questionType) {
    case 'multiple_choice':
      if (typeof question.correctAnswer === 'number' && Array.isArray(question.options)) {
        // Nếu đáp án đúng là chỉ số, trả về giá trị tương ứng từ mảng options
        return question.options[question.correctAnswer];
      }
      return question.correctAnswer;
      
    case 'multiple_answer':
      // Xác định đáp án đúng (ưu tiên correctAnswer nếu correctAnswers rỗng)
      let correctAnswersArray = question.correctAnswers;
      if (!correctAnswersArray || correctAnswersArray.length === 0) {
        if (Array.isArray(question.correctAnswer)) {
          correctAnswersArray = question.correctAnswer;
        }
      }
      
      // Nếu đáp án đúng là mảng chỉ số, chuyển đổi thành mảng giá trị
      if (Array.isArray(correctAnswersArray) && correctAnswersArray.length > 0 && 
          typeof correctAnswersArray[0] === 'number' && Array.isArray(question.options)) {
        return correctAnswersArray.map(index => question.options[index]);
      }
      return correctAnswersArray;
      
    case 'matching':
      // Đối với matching, trả về đối tượng correctAnswer nguyên bản
      // Giao diện sẽ xử lý hiển thị phù hợp
      return question.correctAnswer;
      
    case 'form_completion':
      return question.correctAnswer;
      
    case 'sentence_completion':
      return question.acceptableAnswers;
      
    case 'ordering':
      return question.correctAnswer;
      
    default:
      return question.correctAnswer;
  }
}

// Thêm route mới để lưu tùy chỉnh thời gian
exports.saveTimePreference = async (req, res) => {
  try {
    const { testId } = req.params;
    const { timeLimit } = req.body;
    
    // Validate time limit
    if (timeLimit !== 0 && (!Number.isInteger(timeLimit) || timeLimit < 1)) {
      return res.status(400).json({
        success: false,
        message: 'Thời gian không hợp lệ'
      });
    }
    
    // For authenticated users, save to database
    if (req.user) {
      // Find existing attempt or create new one
      let userAttempt = await UserAttempt.findOne({
        userId: req.user._id,
        testId: testId,
        status: 'in_progress'
      });
      
      if (userAttempt) {
        // Update existing attempt
        userAttempt.timeLimit = timeLimit;
        await userAttempt.save();
      } else {
        // Create new attempt with custom time limit
        userAttempt = new UserAttempt({
          userId: req.user._id,
          testId: testId,
          startTime: new Date(),
          timeLimit: timeLimit,
          status: 'in_progress',
          answers: []
        });
        await userAttempt.save();
      }
    } else {
      // For non-authenticated users, save to session
      if (!req.session.practiceProgress) {
        req.session.practiceProgress = {};
      }
      
      if (!req.session.practiceProgress[testId]) {
        req.session.practiceProgress[testId] = {
          answers: {},
          lastUpdated: new Date()
        };
      }
      
      req.session.practiceProgress[testId].timeLimit = timeLimit;
      req.session.practiceProgress[testId].lastUpdated = new Date();
    }
    
    return res.json({
      success: true,
      message: 'Đã lưu tùy chỉnh thời gian thành công'
    });
  } catch (error) {
    console.error('Save time preference error:', error);
    return res.status(500).json({
      success: false,
      message: 'Lỗi khi lưu tùy chỉnh thời gian: ' + error.message
    });
  }
};
