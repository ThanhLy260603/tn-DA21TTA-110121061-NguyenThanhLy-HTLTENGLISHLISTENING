const User = require('../models/User');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

// Render login page
exports.getLoginPage = (req, res) => {
  if (req.session.user) {
    return res.redirect(req.session.user.role === 'admin' ? '/admin/dashboard' : '/user/dashboard');
  }
  
  const renderData = {
    title: 'Login'
  };
  
  // Chỉ thêm message và error nếu thực sự có giá trị
  if (req.query.message && req.query.message.trim()) {
    renderData.message = req.query.message;
  }
  
  if (req.query.error && req.query.error.trim()) {
    renderData.error = req.query.error;
  }
  
  res.render('auth/login', renderData);
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.render('auth/login', {
        title: 'Login',
        error: 'Please provide both email and password',
        email
      });
    }
    
    const user = await User.findOne({ email });
    
    if (!user || !(await user.comparePassword(password))) {
      return res.render('auth/login', {
        title: 'Login',
        error: 'Invalid email or password',
        email
      });
    }
    if (!user.isVerified) {
      return res.render('auth/login', {
        title: 'Login',
        error: 'Please verify your email address before logging in',
        email
      });
    }

    req.session.user = {
      id: user._id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      role: user.role
    };
    
    const redirectUrl = req.session.returnTo || 
                        (user.role === 'admin' ? '/admin/dashboard' : '/user/dashboard');
    delete req.session.returnTo;
    
    res.redirect(redirectUrl);
  } catch (error) {
    console.error('Login error:', error);
    res.render('auth/login', {
      title: 'Login',
      error: 'An error occurred during login. Please try again.',
      email: req.body.email
    });
  }
};

exports.getRegisterPage = (req, res) => {
  if (req.session.user) {
    return res.redirect(req.session.user.role === 'admin' ? '/admin/dashboard' : '/user/dashboard');
  }
  
  res.render('auth/register', {
    title: 'Register',
    user: {},
    errors: {} 
  });
};

exports.register = async (req, res) => {
  try {
    const { username, email, password, confirmPassword, fullName } = req.body;
    

    const errors = {};
    
    if (!username || username.length < 3) {
      errors.username = 'Username must be at least 3 characters long';
    }
    
    if (!email || !email.match(/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/)) {
      errors.email = 'Please enter a valid email address';
    }
    
    if (!password || password.length < 6) {
      errors.password = 'Password must be at least 6 characters long';
    }
    
    if (password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }
    
    if (!fullName) {
      errors.fullName = 'Full name is required';
    }
    
    if (Object.keys(errors).length > 0) {
      return res.render('auth/register', {
        title: 'Register',
        errors,
        user: { username, email, fullName }
      });
    }
    
    const existingUser = await User.findOne({
      $or: [{ username }, { email }]
    });
    
    if (existingUser) {
      if (existingUser.username === username) {
        errors.username = 'Username is already taken';
      }
      
      if (existingUser.email === email) {
        errors.email = 'Email is already registered';
      }
      
      return res.render('auth/register', {
        title: 'Register',
        errors,
        user: { username, email, fullName }
      });
    }
    
    const verificationToken = crypto.randomBytes(32).toString('hex');

    const user = new User({
      username,
      email,
      password,
      fullName,
      verificationToken
    });
    
    await user.save();
    
    user.isVerified = true;
    user.verificationToken = undefined;
    await user.save();

    res.redirect('/auth/login?message=Registration successful! You can now log in.');
  } catch (error) {
    console.error('Registration error:', error);
    res.render('auth/register', {
      title: 'Register',
      error: 'An error occurred during registration. Please try again.',
      user: {
        username: req.body.username,
        email: req.body.email,
        fullName: req.body.fullName
      }
    });
  }
};

exports.verifyEmail = async (req, res) => {
  try {
    const { token } = req.params;
    
    const user = await User.findOne({ verificationToken: token });
    
    if (!user) {
      return res.render('auth/verify', {
        title: 'Verification Failed',
        error: 'Invalid or expired verification token'
      });
    }
    user.isVerified = true;
    user.verificationToken = undefined;
    await user.save();
    
    res.redirect('/auth/login?message=Email verified! You can now log in.');
  } catch (error) {
    console.error('Verification error:', error);
    res.render('auth/verify', {
      title: 'Verification Failed',
      error: 'An error occurred during verification. Please try again.'
    });
  }
};

//logout
exports.logout = (req, res) => {
  req.session.destroy(err => {
    if (err) {
      console.error('Logout error:', err);
      return res.redirect('/');
    }
    
    // Clear the session cookie
    res.clearCookie('connect.sid');
    
    // Set cache headers to prevent browser caching
    res.set({
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0'
    });

    res.redirect('/');
  });
};

exports.getForgotPasswordPage = (req, res) => {
  res.render('auth/forgot-password', {
    title: 'Forgot Password'
  });
};
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    const user = await User.findOne({ email });
    
    if (!user) {
      return res.render('auth/forgot-password', {
        title: 'Forgot Password',
        success: 'If your email is registered, you will receive password reset instructions.'
      });
    }
    
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetExpiration = Date.now() + 3600000; 
    user.resetPasswordToken = resetToken;
    user.resetPasswordExpires = resetExpiration;
    await user.save();
    
    
    res.render('auth/forgot-password', {
      title: 'Forgot Password',
      success: 'If your email is registered, you will receive password reset instructions.'
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.render('auth/forgot-password', {
      title: 'Forgot Password',
      error: 'An error occurred. Please try again.'
    });
  }
};

exports.getResetPasswordPage = async (req, res) => {
  try {
    const { token } = req.params;
    
    const user = await User.findOne({
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: Date.now() }
    });
    
    if (!user) {
      return res.render('auth/reset-password', {
        title: 'Reset Password',
        error: 'Invalid or expired reset token',
        token: null
      });
    }
    
    res.render('auth/reset-password', {
      title: 'Reset Password',
      token
    });
  } catch (error) {
    console.error('Reset password page error:', error);
    res.render('auth/reset-password', {
      title: 'Reset Password',
      error: 'An error occurred. Please try again.',
      token: null
    });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { token } = req.params;
    const { password, confirmPassword } = req.body;
    
    if (!password || password.length < 6) {
      return res.render('auth/reset-password', {
        title: 'Reset Password',
        error: 'Password must be at least 6 characters long',
        token
      });
    }
    
    if (password !== confirmPassword) {
      return res.render('auth/reset-password', {
        title: 'Reset Password',
        error: 'Passwords do not match',
        token
      });
    }
    const user = await User.findOne({
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: Date.now() }
    });
    
    if (!user) {
      return res.render('auth/reset-password', {
        title: 'Reset Password',
        error: 'Invalid or expired reset token',
        token: null
      });
    }
    
    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    res.redirect('/auth/login?message=Password has been reset successfully. You can now log in with your new password.');
  } catch (error) {
    console.error('Reset password error:', error);
    res.render('auth/reset-password', {
      title: 'Reset Password',
      error: 'An error occurred. Please try again.',
      token: req.params.token
    });
  }
};