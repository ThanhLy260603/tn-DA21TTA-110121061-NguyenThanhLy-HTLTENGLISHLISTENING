const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');

// Các route không yêu cầu đăng nhập
router.get('/', userController.getPracticeTests);
router.get('/results', userController.getPracticeResults);
router.get('/results/:testId', userController.getPracticeResults);
router.get('/:testId', userController.startPracticeTest);
router.get('/:testId/start', userController.startPracticeTest);
router.post('/:testId/submit', userController.submitPracticeTest);

// Route cho người dùng đã đăng nhập (optional auth)
router.post('/:testId/save-progress', userController.savePracticeProgress);
router.post('/:testId/save-time-preference', userController.saveTimePreference);

module.exports = router;
