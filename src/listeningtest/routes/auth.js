const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { redirectIfAuthenticated } = require('../middleware/auth');

// GET login page
router.get('/login', redirectIfAuthenticated, authController.getLoginPage);

// POST login form
router.post('/login', redirectIfAuthenticated, authController.login);

// GET register page
router.get('/register', redirectIfAuthenticated, authController.getRegisterPage);

// POST register form
router.post('/register', redirectIfAuthenticated, authController.register);

// GET email verification
router.get('/verify/:token', authController.verifyEmail);

// GET logout
router.get('/logout', authController.logout);

// GET forgot password page
router.get('/forgot-password', redirectIfAuthenticated, authController.getForgotPasswordPage);

// POST forgot password form
router.post('/forgot-password', redirectIfAuthenticated, authController.forgotPassword);

// GET reset password page
router.get('/reset-password/:token', redirectIfAuthenticated, authController.getResetPasswordPage);

// POST reset password form
router.post('/reset-password/:token', redirectIfAuthenticated, authController.resetPassword);

module.exports = router;