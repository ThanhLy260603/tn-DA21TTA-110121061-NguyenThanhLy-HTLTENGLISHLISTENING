const UserAttempt = require('../models/UserAttempt');

async function saveUserAttempt(userId, testId, results, timeSpent) {
  try {
    console.log('Saving user attempt to database...');
    console.log('User ID:', userId);
    console.log('Test ID:', testId);
    
    // Tính tổng điểm
    const totalScore = results.reduce((sum, result) => sum + (result.score || 0), 0);
    const maxScore = results.reduce((sum, result) => sum + (result.possibleScore || 0), 0);
    
    // Tạo mảng answers theo định dạng của UserAttempt
    const userAttemptAnswers = results.map(result => ({
      questionId: result.questionId,
      userAnswer: result.userAnswer,
      isCorrect: result.isCorrect,
      score: result.score || 0
    }));
    
    // Tạo UserAttempt mới
    const userAttempt = new UserAttempt({
      userId: userId,
      testId: testId,
      startTime: new Date(Date.now() - (timeSpent * 1000)),
      completedAt: new Date(),
      score: totalScore,
      maxScore: maxScore,
      answers: userAttemptAnswers,
      status: 'completed'
    });
    
    await userAttempt.save();
    console.log('Results saved to database successfully');
    return true;
  } catch (error) {
    console.error('Error saving results to database:', error);
    return false;
  }
}

module.exports = saveUserAttempt; 