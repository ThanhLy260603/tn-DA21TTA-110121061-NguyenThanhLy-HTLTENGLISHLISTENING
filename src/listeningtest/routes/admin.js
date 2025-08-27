const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// File validation utility
function validateAudioFile(filePath) {
  return new Promise((resolve, reject) => {
    fs.readFile(filePath, (err, data) => {
      if (err) {
        return reject(new Error('Cannot read uploaded file'));
      }
      
      // Check file size
      if (data.length === 0) {
        return reject(new Error('Uploaded file is empty'));
      }
      
      // Check minimum file size (should be at least a few KB for valid audio)
      if (data.length < 1024) {
        return reject(new Error('File too small to be valid audio'));
      }
      
      // Basic file header validation
      const firstBytes = data.slice(0, 12);
      const header = firstBytes.toString('hex').toUpperCase();
      
      // Check for common audio file signatures
      const isMP3 = header.startsWith('494433') || header.startsWith('FFFB') || header.startsWith('FFF3');
      const isM4A = header.includes('667479704D344120') || header.includes('66747970');
      const isWAV = header.startsWith('52494646') && header.includes('57415645');
      const isOGG = header.startsWith('4F676753');
      
      if (!isMP3 && !isM4A && !isWAV && !isOGG) {
        return reject(new Error('File does not appear to be a valid audio format'));
      }
      
      resolve(true);
    });
  });
}

// Ensure upload directories exist
const uploadDir = path.join(__dirname, '../public/uploads/audio');
const imageUploadDir = path.join(__dirname, '../public/uploads/images');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
if (!fs.existsSync(imageUploadDir)) {
  fs.mkdirSync(imageUploadDir, { recursive: true });
}

// Set up multer for audio file uploads
const storage = multer.diskStorage({
  destination: function(req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function(req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  fileFilter: function(req, file, cb) {
    console.log('Processing file:', file.originalname, 'MIME:', file.mimetype);
    
    // Xử lý trường hợp người dùng chọn uploadType là 'url'
    if (req.body.uploadType === 'url') {
      return cb(null, false);
    }
    
    // Kiểm tra cả mimetype và extension với các format mở rộng
    const allowedMimes = [
      'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/m4a', 
      'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/x-wav',
      'video/mp4' // M4A files sometimes have this mimetype
    ];
    
    const allowedExtensions = ['.mp3', '.wav', '.ogg', '.m4a', '.aac'];
    const fileExt = path.extname(file.originalname).toLowerCase();
    
    // Accept if mimetype matches OR extension matches
    if (allowedMimes.includes(file.mimetype) || allowedExtensions.includes(fileExt)) {
      console.log('File accepted:', file.originalname);
      return cb(null, true);
    }
    
    console.log('File rejected:', file.originalname, 'MIME:', file.mimetype, 'Ext:', fileExt);
    cb(new Error('Only audio files (MP3, WAV, OGG, M4A, AAC) are allowed!'));
  },
  limits: { 
    fileSize: 50 * 1024 * 1024, // Increase to 50MB
    files: 1
  }
});

// Set up multer for image file uploads
const imageStorage = multer.diskStorage({
  destination: function(req, file, cb) {
    cb(null, imageUploadDir);
  },
  filename: function(req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const uploadImage = multer({ 
  storage: imageStorage,
  fileFilter: function(req, file, cb) {
    // Kiểm tra file ảnh
    const imageTypes = /jpeg|jpg|png|gif|webp|image\/jpeg|image\/jpg|image\/png|image\/gif|image\/webp/;
    const mimetype = imageTypes.test(file.mimetype);
    const extname = imageTypes.test(path.extname(file.originalname).toLowerCase());
    
    if (file.mimetype.startsWith('image/') || mimetype || extname) {
      return cb(null, true);
    }
    
    cb(new Error('Only image files (JPEG, PNG, GIF, WEBP) are allowed!'));
  },
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB max file size cho ảnh
});

// Cấu hình multer cho cả audio và ảnh
const uploadMultiple = multer({
  storage: multer.diskStorage({
    destination: function(req, file, cb) {
      if (file.fieldname === 'audioFile') {
        cb(null, uploadDir);
      } else if (file.fieldname === 'questionImage') {
        cb(null, imageUploadDir);
      } else {
        cb(new Error('Unknown field name'));
      }
    },
    filename: function(req, file, cb) {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      cb(null, uniqueSuffix + path.extname(file.originalname));
    }
  }),
  fileFilter: function(req, file, cb) {
    console.log('Processing multiple file:', file.fieldname, file.originalname, 'MIME:', file.mimetype);
    
    if (file.fieldname === 'audioFile') {
      const allowedMimes = [
        'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/m4a', 
        'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/x-wav',
        'video/mp4' // M4A files sometimes have this mimetype
      ];
      
      const allowedExtensions = ['.mp3', '.wav', '.ogg', '.m4a', '.aac'];
      const fileExt = path.extname(file.originalname).toLowerCase();
      
      if (allowedMimes.includes(file.mimetype) || allowedExtensions.includes(fileExt)) {
        return cb(null, true);
      }
      return cb(new Error('Only audio files (MP3, WAV, OGG, M4A, AAC) are allowed for audio field!'));
    } else if (file.fieldname === 'questionImage') {
      const allowedMimes = [
        'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'
      ];
      const allowedExtensions = ['.jpeg', '.jpg', '.png', '.gif', '.webp'];
      const fileExt = path.extname(file.originalname).toLowerCase();
      
      if (allowedMimes.includes(file.mimetype) || allowedExtensions.includes(fileExt)) {
        return cb(null, true);
      }
      return cb(new Error('Only image files (JPEG, PNG, GIF, WebP) are allowed for image field!'));
    }
    cb(new Error('Unknown field name'));
  },
  limits: { 
    fileSize: 50 * 1024 * 1024, // 50MB for both audio and images
    files: 2 // Max 2 files (1 audio + 1 image)
  }
});

// Tạo cấu hình multer mới cho update
const uploadUpdate = multer({ 
  storage: storage,
  fileFilter: function(req, file, cb) {
    console.log('Processing update file:', file.originalname, 'MIME:', file.mimetype);
    
    // For updates, be more permissive but still validate
    const allowedMimes = [
      'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/m4a', 
      'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/x-wav',
      'video/mp4' // M4A files sometimes have this mimetype
    ];
    
    const allowedExtensions = ['.mp3', '.wav', '.ogg', '.m4a', '.aac'];
    const fileExt = path.extname(file.originalname).toLowerCase();
    
    if (allowedMimes.includes(file.mimetype) || allowedExtensions.includes(fileExt)) {
      return cb(null, true);
    }
    
    cb(new Error('Only audio files are allowed for updates!'));
  },
  limits: { 
    fileSize: 50 * 1024 * 1024,
    files: 1
  }
});

// Middleware xử lý lỗi Multer
const handleMulterError = (err, req, res, next) => {
  if (err instanceof multer.MulterError || err.message.includes('Only audio files')) {
    console.error('Multer error:', err.message);
    // Redirect về form với thông báo lỗi
    return res.status(400).render('admin/passages/create', {
      title: 'Create Listening Passage',
      passage: req.body,
      error: err.message
    });
  }
  next(err);
};

// Admin dashboard
router.get('/dashboard', adminController.getDashboard);

// ===== LISTENING PASSAGES ROUTES =====
router.get('/passages', adminController.getPassages);
router.get('/passages/create', adminController.getCreatePassageForm);

// Cập nhật route để xử lý lỗi upload và phương thức URL
router.post('/passages', (req, res, next) => {
  // Kiểm tra uploadType trước khi gọi multer
  if (req.body.uploadType === 'url') {
    // Nếu là URL, bỏ qua multer và gọi trực tiếp controller
    return adminController.createPassage(req, res, next);
  }
  
  // Nếu là upload file, sử dụng multer
  upload.single('audio')(req, res, async (err) => {
    if (err) {
      console.error('Upload error:', err.message);
      return res.status(400).render('admin/passages/create', {
        title: 'Create Listening Passage',
        passage: req.body,
        error: err.message
      });
    }
    
    // If a file was uploaded, validate it
    if (req.file) {
      try {
        await validateAudioFile(req.file.path);
        console.log('Audio file validation passed:', req.file.filename);
      } catch (validationError) {
        console.error('Audio file validation failed:', validationError.message);
        
        // Delete the invalid file
        try {
          fs.unlinkSync(req.file.path);
        } catch (deleteError) {
          console.error('Failed to delete invalid file:', deleteError);
        }
        
        return res.status(400).render('admin/passages/create', {
          title: 'Create Listening Passage',
          passage: req.body,
          error: `Invalid audio file: ${validationError.message}`
        });
      }
    }
    
    // Tiếp tục xử lý nếu không có lỗi
    next();
  });
}, adminController.createPassage);

router.get('/passages/:passageId', adminController.getPassageDetails);
router.get('/passages/:passageId/edit', adminController.getEditPassageForm);

// Cập nhật route edit tương tự như create
router.post('/passages/:passageId/edit', (req, res, next) => {
  if (req.body.uploadType === 'url') {
    return adminController.updatePassage(req, res, next);
  }
  
  upload.single('audio')(req, res, async (err) => {
    if (err) {
      console.error('Upload error:', err.message);
      return res.status(400).render('admin/passages/edit', {
        title: 'Edit Listening Passage',
        passage: { ...req.body, _id: req.params.passageId },
        error: err.message
      });
    }
    
    // If a file was uploaded, validate it
    if (req.file) {
      try {
        await validateAudioFile(req.file.path);
        console.log('Audio file validation passed for edit:', req.file.filename);
      } catch (validationError) {
        console.error('Audio file validation failed for edit:', validationError.message);
        
        // Delete the invalid file
        try {
          fs.unlinkSync(req.file.path);
        } catch (deleteError) {
          console.error('Failed to delete invalid file:', deleteError);
        }
        
        return res.status(400).render('admin/passages/edit', {
          title: 'Edit Listening Passage',
          passage: { ...req.body, _id: req.params.passageId },
          error: `Invalid audio file: ${validationError.message}`
        });
      }
    }
    
    next();
  });
}, adminController.updatePassage);

// Route mới cho update với cấu hình multer khác
router.post('/passages/:passageId/update', uploadUpdate.any(), adminController.updatePassage);

// THÊM ROUTE DELETE CHO PASSAGES
router.delete('/passages/:passageId', adminController.deletePassage);

// ===== QUESTIONS ROUTES =====
router.get('/passages/:passageId/questions/create', adminController.getCreateQuestionForm);
router.post('/passages/:passageId/questions/create', uploadMultiple.single('questionImage'), adminController.createQuestion);

// Add this new route to handle form submissions from create.ejs
router.post('/questions', uploadMultiple.single('questionImage'), adminController.createQuestion);

// Đảm bảo có route đúng cho việc chỉnh sửa câu hỏi
router.get('/questions/:questionId/edit', adminController.getEditQuestionForm);
router.post('/questions/:questionId/edit', uploadMultiple.single('questionImage'), adminController.updateQuestion);
router.delete('/questions/:questionId', adminController.deleteQuestion);

// ===== TESTS ROUTES =====
router.get('/tests', adminController.getTests);
router.get('/tests/create', adminController.getCreateTestForm);
router.post('/tests/create', adminController.createTest);
// Thêm vào file routes/admin.js
router.get('/tests/preview/:testId', adminController.previewTest);
router.get('/tests/:testId/edit', adminController.getEditTestForm);
router.post('/tests/:testId/edit', adminController.updateTest);
router.delete('/tests/:testId', adminController.deleteTest);

// Get passage questions (AJAX)
router.get('/passages/:passageId/questions', adminController.getPassageQuestions);

// ===== TEST POOLS ROUTES =====
router.get('/pools', adminController.getTestPools);
router.get('/pools/create', adminController.getCreateTestPoolForm);
router.post('/pools/create', adminController.createTestPool);
router.get('/pools/:poolId/edit', adminController.getEditTestPoolForm);
router.post('/pools/:poolId/edit', adminController.updateTestPool);
router.delete('/pools/:poolId', adminController.deleteTestPool);
router.get('/pools/:poolId/random-test', adminController.generateRandomTest);

// ===== STATISTICS ROUTES =====
router.get('/statistics/tests', adminController.getTestStatistics);
router.get('/statistics/users', adminController.getUserStatistics);

module.exports = router;