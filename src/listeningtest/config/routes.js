// Import route modules
const authRoutes = require('../routes/auth');
const userRoutes = require('../routes/user');
const practiceRoutes = require('../routes/practice');
const adminRoutes = require('../routes/admin');

// Auth middleware
const { requireAuth, requireAdmin } = require('../middleware/auth');

module.exports = function(app) {
  // Home page
  app.get('/', (req, res) => {
    res.render('index', { 
      title: 'Welcome to Listening Practice'
    });
  });

  // Authentication routes
  app.use('/auth', authRoutes);
  
  // Practice routes (không yêu cầu đăng nhập) - phải đặt trước route /user
  app.use('/user/practice', practiceRoutes);

  // User routes (require authentication)
  app.use('/user', requireAuth, userRoutes);

  // Admin routes (require admin privileges)
  app.use('/admin', requireAuth, requireAdmin, adminRoutes);
};