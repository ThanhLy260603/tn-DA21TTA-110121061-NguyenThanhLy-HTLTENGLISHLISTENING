const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const logUserStatus = require('../middleware/logUserStatus');
const saveUserAttempt = require('../utils/saveUserAttempt');
const UserAttempt = require('../models/UserAttempt');

// Tất cả các route trong file này đều yêu cầu đăng nhập
// (middleware requireAuth đã được áp dụng ở config/routes.js)
router.get('/dashboard', userController.getDashboard);
router.get('/tests', userController.getTests);
router.get('/test/:testId/start', userController.startTest);
router.post('/test/:testId/submit', userController.submitTest);
router.get('/test-results/:attemptId', userController.getTestResults);
router.get('/history', userController.getHistory);
router.get('/practice/tests', userController.getPracticeTests);
router.get('/practice/:testId', userController.startPracticeTest);
router.get('/practice/:testId/start', userController.startPracticeTest);
router.post('/practice/:testId/submit', logUserStatus, userController.submitPracticeTest);
router.get('/practice-results/:testId', userController.getPracticeResults);

// Thêm route mới để lưu kết quả vào cơ sở dữ liệu
router.post('/practice/:testId/save-to-db', async (req, res) => {
  try {
    console.log('Save to DB route called');
    
    // Kiểm tra xem người dùng đã đăng nhập chưa
    if (!req.session.user) {
      return res.status(401).json({
        success: false,
        message: 'Bạn cần đăng nhập để lưu kết quả'
      });
    }
    
    // Kiểm tra xem có kết quả trong session không
    if (!req.session.practiceResults) {
      return res.status(400).json({
        success: false,
        message: 'Không tìm thấy kết quả bài làm'
      });
    }
    
    const { testId, results, timeSpent } = req.session.practiceResults;
    
    // Lưu vào cơ sở dữ liệu
    const saved = await saveUserAttempt(req.session.user.id, testId, results, timeSpent);
    
    if (saved) {
      return res.json({
        success: true,
        message: 'Đã lưu kết quả vào cơ sở dữ liệu'
      });
    } else {
      return res.status(500).json({
        success: false,
        message: 'Lỗi khi lưu kết quả vào cơ sở dữ liệu'
      });
    }
  } catch (error) {
    console.error('Save to DB error:', error);
    return res.status(500).json({
      success: false,
      message: 'Lỗi khi lưu kết quả: ' + error.message
    });
  }
});

// Thêm vào file routes/user.js
router.get('/attempts/:id/details', async (req, res) => {
  try {
    const attemptId = req.params.id;
    
    // Kiểm tra xem người dùng đã đăng nhập chưa
    if (!req.session.user) {
      return res.status(401).json({ 
        success: false, 
        message: 'Bạn cần đăng nhập để xem thông tin chi tiết' 
      });
    }
    
    // Tìm thông tin chi tiết của lần làm bài
    const attempt = await UserAttempt.findById(attemptId)
      .populate('testId')
      .populate('answers.questionId');
    
    // Kiểm tra xem lần làm bài có tồn tại không
    if (!attempt) {
      return res.status(404).json({ 
        success: false, 
        message: 'Không tìm thấy thông tin lần làm bài' 
      });
    }
    
    // Kiểm tra xem lần làm bài có thuộc về người dùng hiện tại không
    if (attempt.userId.toString() !== req.session.user.id) {
      return res.status(403).json({ 
        success: false, 
        message: 'Bạn không có quyền xem thông tin này' 
      });
    }
    
    // Xử lý dữ liệu trước khi trả về
    const formattedAnswers = attempt.answers.map(answer => {
      const question = answer.questionId;
      const questionType = question.questionType;
      
      // Tạo object cơ bản
      const formattedAnswer = {
        questionId: question._id,
        questionTitle: question.questionTitle,
        questionText: question.questionText,
        questionImage: question.questionImage,
        questionType: questionType,
        userAnswer: answer.userAnswer,
        isCorrect: answer.isCorrect,
        score: answer.score
      };
      
      // Thêm thông tin đặc biệt cho từng loại câu hỏi
      switch (questionType) {
        case 'multiple_choice':
          formattedAnswer.options = question.options;
          formattedAnswer.correctAnswer = question.correctAnswer;
          formattedAnswer.userAnswer = formatUserAnswer(answer.userAnswer, questionType, question);
          break;
          
        case 'multiple_answer':
          formattedAnswer.options = question.options;
          formattedAnswer.correctAnswer = question.correctAnswer; // Sửa từ correctAnswers
          formattedAnswer.userAnswer = formatUserAnswer(answer.userAnswer, questionType, question);
          break;
          
        case 'matching':
          formattedAnswer.matchingItems = question.matchingItems;
          formattedAnswer.correctAnswer = question.correctAnswer;
          formattedAnswer.shuffleOptions = question.shuffleOptions;
          break;
          
        case 'form_completion':
          formattedAnswer.formFields = question.formFields;
          formattedAnswer.correctAnswer = question.correctAnswer;
          // Không định dạng userAnswer, giữ nguyên object
          break;
          
        case 'sentence_completion':
          formattedAnswer.acceptableAnswers = question.acceptableAnswers;
          formattedAnswer.correctAnswer = question.correctAnswer;
          formattedAnswer.userAnswer = formatUserAnswer(answer.userAnswer, questionType, question);
          break;
          
        case 'map_plan_labeling':
          formattedAnswer.labelFields = question.labelFields;
          formattedAnswer.correctAnswer = question.correctAnswer;
          break;
          
        default:
          formattedAnswer.userAnswer = formatUserAnswer(answer.userAnswer, questionType, question);
      }
      
      return formattedAnswer;
    });
    
    // Tính toán điểm IELTS nếu chưa có hoặc bằng 0
    let ieltsScore = attempt.ieltsScore;
    let ieltsDescription = attempt.ieltsDescription;
    
    if (!ieltsScore || ieltsScore === 0) {
      const { convertToIELTSScore, getIELTSDescription } = require('../utils/scoreConverter');
      const scoreOn40Scale = attempt.maxScore > 0 ? Math.round((attempt.score / attempt.maxScore) * 40) : 0;
      ieltsScore = convertToIELTSScore(scoreOn40Scale);
      ieltsDescription = getIELTSDescription(ieltsScore);
      
      // Cập nhật vào database
      if (ieltsScore > 0) {
        await UserAttempt.findByIdAndUpdate(attemptId, {
          ieltsScore: ieltsScore,
          ieltsDescription: ieltsDescription
        });
      }
    }
    
    // Trả về thông tin chi tiết
    res.json({
      success: true,
      attempt: {
        _id: attempt._id,
        testTitle: attempt.testId ? attempt.testId.title : 'Bài luyện tập đã xóa',
        status: attempt.status,
        score: attempt.score,
        maxScore: attempt.maxScore,
        ieltsScore: ieltsScore,
        ieltsDescription: ieltsDescription,
        createdAt: attempt.createdAt
      },
      answers: formattedAnswers
    });
  } catch (error) {
    console.error('Error fetching attempt details:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Lỗi khi tải thông tin chi tiết: ' + error.message 
    });
  }
});

// Hàm định dạng userAnswer
function formatUserAnswer(userAnswer, questionType, question) {
  if (userAnswer === undefined || userAnswer === null) {
    return 'Không có câu trả lời';
  }
  
  switch (questionType) {
    case 'multiple_choice':
      if (typeof userAnswer === 'number' && question.options) {
        return String.fromCharCode(65 + userAnswer); // Chuyển số thành chữ cái
      }
      return String(userAnswer);
      
    case 'multiple_answer':
      if (Array.isArray(userAnswer)) {
        return userAnswer.map(idx => String.fromCharCode(65 + idx)).join(', ');
      }
      return String(userAnswer);
      
    case 'matching':
      // Định dạng đặc biệt cho matching
      if (typeof userAnswer === 'object' && userAnswer !== null) {
        const formattedMatches = [];
        for (const [key, value] of Object.entries(userAnswer)) {
          const itemA = question.matchingItems?.itemsA?.[key] || key;
          const itemB = question.matchingItems?.itemsB?.[value] || value;
          formattedMatches.push(`${itemA} → ${itemB}`);
        }
        return formattedMatches.join(', ');
      }
      return String(userAnswer);
      
    case 'form_completion':
      // Xử lý đặc biệt cho form_completion
      if (typeof userAnswer === 'object' && userAnswer !== null) {
        // Trả về nguyên object để xử lý ở client
        return userAnswer;
      }
      return String(userAnswer);
      
    default:
      return String(userAnswer);
  }
}

module.exports = router;