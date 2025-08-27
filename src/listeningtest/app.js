require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const expressLayouts = require('express-ejs-layouts');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const cookieParser = require('cookie-parser');
const methodOverride = require('method-override');
// CSRF protection removed as requested
// const csrf = require('csurf');

// Create Express app
const app = express();

// Connect to database
require('./config/database');


// View engine setup
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(expressLayouts);
app.set('layout', 'layouts/main');

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));
app.use(methodOverride('_method'));

// Sửa lại cấu hình static files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// HOẶC nếu file audio nằm trong thư mục public/uploads
app.use(express.static(path.join(__dirname, 'public')));


// Session configuration
app.use(session({
  secret: process.env.SESSION_SECRET || 'your-secret-key',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    mongoUrl: process.env.MONGODB_URI || 'mongodb://localhost:27017/listening-practice'
  }),
  cookie: {
    maxAge: 1000 * 60 * 60 * 24 // 1 day
  }
}));

// CSRF protection removed as requested
// const csrfProtection = csrf({ cookie: true });
// app.use(csrfProtection);
// app.use((req, res, next) => {
//   res.locals.csrfToken = req.csrfToken();
//   next();
// });

// Global variables middleware
app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  res.locals.isAdmin = req.session.user ? req.session.user.role === 'admin' : false;
  
  // Debug log để kiểm tra session
  console.log('Session user:', req.session.user ? 'Logged in' : 'Not logged in');
  console.log('Locals user:', res.locals.user ? 'Set' : 'Not set');
  
  next();
});

// Thêm middleware debug
app.use((req, res, next) => {
  console.log(`${req.method} ${req.path}`);
  next();
});

// Routes
const routes = require('./config/routes');
routes(app);

// Kiểm tra xem route practice đã được đăng ký đúng cách chưa
// Thêm đoạn code sau vào app.js nếu chưa có
const practiceRoutes = require('./routes/practice');
app.use('/practice', practiceRoutes);

// Redirect từ URL cũ sang URL mới
app.get('/test/preview/:testId', (req, res) => {
  res.redirect(`/admin/tests/preview/${req.params.testId}`);
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).render('error', {
    title: 'Error',
    message: err.message || 'An unexpected error occurred'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).render('error', {
    title: 'Page Not Found',
    message: 'The page you requested does not exist'
  });
});

module.exports = app;