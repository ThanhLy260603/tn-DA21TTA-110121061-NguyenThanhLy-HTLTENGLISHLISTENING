/**
 * Authentication middleware
 * Provides functions to protect routes that require authentication or admin privileges
 */

// Middleware to check if user is authenticated
exports.requireAuth = (req, res, next) => {
  // Check if user is logged in (has active session)
  if (!req.session.user) {
    // Store the original URL they were trying to access
    req.session.returnTo = req.originalUrl;
    
    // Redirect to login page with message
    return res.redirect('/auth/login?message=Please log in to access this page');
  }
  
  // User is authenticated, proceed to the next middleware/route handler
  next();
};

// Middleware to check if user is an admin
exports.requireAdmin = (req, res, next) => {
  // This should only run after requireAuth, so we know user exists
  if (req.session.user.role !== 'admin') {
    // User is not an admin
    return res.status(403).render('error', {
      title: 'Access Denied',
      message: 'You do not have permission to access this page'
    });
  }
  
  // User is an admin, proceed to the next middleware/route handler
  next();
};

// Optional middleware to make user data available to views
exports.setUserLocals = (req, res, next) => {
  res.locals.user = req.session.user || null;
  res.locals.isAdmin = req.session.user ? req.session.user.role === 'admin' : false;
  next();
};

// Optional middleware to check if user is already logged in (for auth pages)
exports.redirectIfAuthenticated = (req, res, next) => {
  if (req.session.user) {
    // User is already logged in, redirect to dashboard
    return res.redirect(req.session.user.role === 'admin' ? '/admin/dashboard' : '/user/dashboard');
  }
  
  // User is not logged in, proceed to the next middleware/route handler
  next();
};