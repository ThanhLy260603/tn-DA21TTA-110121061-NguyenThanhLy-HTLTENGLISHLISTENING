const UserAttempt = require('../models/UserAttempt');
const { convertToIELTSScore, getIELTSDescription } = require('../utils/scoreConverter');

module.exports = async function(req, res, next) {
  console.log('==== logUserStatus middleware called ====');
  console.log('URL:', req.originalUrl);
  console.log('Method:', req.method);
  console.log('User login status:', req.session.user ? 'Logged in as ' + req.session.user.id : 'Not logged in');
  
  // Lưu trạng thái đăng nhập vào req để sử dụng sau này
  if (req.session.user) {
    req.isLoggedIn = true;
    req.userId = req.session.user.id;
    
    // Lưu middleware gốc để gọi sau khi xử lý
    const originalSend = res.send;
    
    // Ghi đè phương thức send
    res.send = function(body) {
      console.log('Response intercepted in middleware');
      
      try {
        // Nếu là JSON response thành công
        if (typeof body === 'string' && body.includes('"success":true')) {
          console.log('Successful response detected');
          
          // Nếu có kết quả trong session
          if (req.session.practiceResults) {
            console.log('Practice results found in session');
            const { testId, results, timeSpent } = req.session.practiceResults;
            
            console.log('Test ID:', testId);
            console.log('Time spent:', timeSpent);
            console.log('Results count:', results.length);
            
            // Tính tổng điểm
            const totalScore = results.reduce((sum, result) => sum + (result.score || 0), 0);
            const maxScore = results.reduce((sum, result) => sum + (result.possibleScore || 0), 0);
            
            console.log('Total score:', totalScore, 'out of', maxScore);
            
            // Tính điểm IELTS dựa trên điểm số thực tế
            const scoreOn40Scale = maxScore > 0 ? Math.round((totalScore / maxScore) * 40) : 0;
            const ieltsScore = convertToIELTSScore(scoreOn40Scale);
            const ieltsDescription = getIELTSDescription(ieltsScore);
            
            const correctAnswers = results.filter(result => result.isCorrect).length;
            
            console.log('Score:', totalScore, '/', maxScore, '→ IELTS Band:', ieltsScore);
            
            // Tạo mảng answers theo định dạng của UserAttempt
            const userAttemptAnswers = results.map(result => ({
              questionId: result.questionId,
              userAnswer: result.userAnswer,
              isCorrect: result.isCorrect,
              score: result.score || 0
            }));
            
            // Tạo UserAttempt mới
            const userAttempt = new UserAttempt({
              userId: req.session.user.id,
              testId: testId,
              startTime: new Date(Date.now() - (timeSpent * 1000)),
              completedAt: new Date(),
              score: totalScore,
              maxScore: maxScore,
              answers: userAttemptAnswers,
              status: 'completed',
              ieltsScore: ieltsScore,
              ieltsDescription: ieltsDescription
            });
            
            console.log('Attempting to save to database...');
            console.log('UserAttempt data:', JSON.stringify(userAttempt, null, 2));
            
            // Lưu vào cơ sở dữ liệu
            userAttempt.save()
              .then(() => console.log('Results saved to database successfully'))
              .catch(err => console.error('Error saving results to database:', err));
          } else {
            console.log('No practice results found in session');
          }
        } else {
          console.log('Not a successful response or not JSON');
          console.log('Response body:', body.substring(0, 200) + '...');
        }
      } catch (error) {
        console.error('Error in middleware when saving results:', error);
      }
      
      // Gọi phương thức send gốc
      return originalSend.call(this, body);
    };
  }
  
  next();
};
