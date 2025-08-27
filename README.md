# 🎯 HỆ THỐNG LUYỆN NGHE TIẾNG ANH - ĐỒ ÁN TỐT NGHIỆP


## 🎯 GIỚI THIỆU ĐỒ ÁN

**Hệ thống Luyện nghe Tiếng Anh** là một ứng dụng web toàn diện được phát triển nhằm hỗ trợ việc học và luyện tập kỹ năng nghe tiếng Anh. Đây là đồ án tốt nghiệp được xây dựng với mục tiêu tạo ra một nền tảng học tập hiện đại, tương tác và hiệu quả.

### 🌟 Điểm nổi bật:
- **Giao diện hiện đại**: Thiết kế responsive với Tailwind CSS
- **Trải nghiệm mượt mà**: Auto-switching audio khi cuộn trang
- **Đa dạng câu hỏi**: 6 loại câu hỏi khác nhau (Multiple Choice, Matching, Form Completion...)
- **Quản lý thông minh**: Hệ thống admin toàn diện
- **Analytics chi tiết**: Theo dõi tiến độ và thống kê hiệu suất

---

## 🎯 MỤC TIÊU HỆ THỐNG

### Mục tiêu chính:
1. **Tạo nền tảng học tập hiệu quả** cho việc luyện nghe tiếng Anh
2. **Cung cấp trải nghiệm học tập tương tác** với công nghệ hiện đại
3. **Hỗ trợ đa dạng định dạng câu hỏi** phù hợp với các kỳ thi quốc tế
4. **Quản lý và theo dõi tiến độ học tập** một cách chi tiết

### Mục tiêu kỹ thuật:
- Xây dựng kiến trúc MVC rõ ràng và dễ bảo trì
- Tối ưu hiệu suất với database MongoDB
- Đảm bảo bảo mật với session-based authentication
- Responsive design cho mọi thiết bị

### Đối tượng sử dụng:
- **Học viên**: Người học tiếng Anh muốn cải thiện kỹ năng nghe
- **Giáo viên/Admin**: Người tạo và quản lý nội dung bài học
- **Trung tâm đào tạo**: Tổ chức muốn triển khai hệ thống học tập

---

## 🏗️ KIẾN TRÚC HỆ THỐNG

### Kiến trúc tổng quan:
```
┌─────────────────────────────────────────────────────────────┐
│                    PRESENTATION LAYER                      │
│  ┌─────────────────┐ ┌─────────────────┐ ┌──────────────── │
│  │   User Views    │ │   Admin Views   │ │  Auth Views     │
│  │   (EJS)         │ │   (EJS)         │ │  (EJS)          │
│  └─────────────────┘ └─────────────────┘ └─────────────────┘
└─────────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────────┐
│                    APPLICATION LAYER                       │
│  ┌─────────────────┐ ┌─────────────────┐ ┌──────────────── │
│  │  Controllers    │ │   Middleware    │ │     Routes      │
│  │ (MVC Pattern)   │ │ (Auth, Session) │ │  (Express.js)   │
│  └─────────────────┘ └─────────────────┘ └─────────────────┘
└─────────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────────┐
│                     BUSINESS LAYER                         │
│  ┌─────────────────┐ ┌─────────────────┐ ┌──────────────── │
│  │     Models      │ │     Utils       │ │   Validation    │
│  │  (Mongoose)     │ │  (Scoring,etc)  │ │  (Express-Val)  │
│  └─────────────────┘ └─────────────────┘ └─────────────────┘
└─────────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────────┐
│                      DATA LAYER                            │
│  ┌─────────────────┐ ┌─────────────────┐ ┌──────────────── │
│  │   MongoDB       │ │  File Storage   │ │    Session      │
│  │   Database      │ │  (Audio/Images) │ │     Store       │
│  └─────────────────┘ └─────────────────┘ └─────────────────┘
└─────────────────────────────────────────────────────────────┘
```

### Kiến trúc chi tiết:

#### 1. **Presentation Layer (Tầng Giao diện)**
- **EJS Templates**: Server-side rendering với layouts động
- **Tailwind CSS**: Utility-first CSS framework cho styling
- **Responsive Design**: Tối ưu cho desktop, tablet, mobile
- **Interactive Components**: JavaScript vanilla cho tương tác client-side

#### 2. **Application Layer (Tầng Ứng dụng)**
- **Express.js Framework**: Web framework chính
- **MVC Architecture**: Tách biệt Model-View-Controller
- **Middleware Stack**: Authentication, session, validation
- **Routing System**: RESTful APIs và web routes

#### 3. **Business Layer (Tầng Logic nghiệp vụ)**
- **Mongoose Models**: ODM cho MongoDB với validation
- **Business Logic**: Xử lý scoring, audio handling
- **Data Validation**: Input validation và sanitization
- **File Management**: Upload và quản lý file audio/image

#### 4. **Data Layer (Tầng Dữ liệu)**
- **MongoDB**: NoSQL database chính
- **Session Store**: MongoDB-based session storage
- **File System**: Local storage cho media files
- **Indexing Strategy**: Optimized queries cho performance

---

## 💻 CÔNG NGHỆ SỬ DỤNG

### Backend Technologies:
| Công nghệ | Phiên bản | Mục đích sử dụng |
|-----------|-----------|------------------|
| **Node.js** | >= 14.0 | JavaScript runtime environment |
| **Express.js** | ^4.18.2 | Web application framework |
| **MongoDB** | >= 4.0 | NoSQL database |
| **Mongoose** | ^6.9.1 | MongoDB object modeling |

### Frontend Technologies:
| Công nghệ | Phiên bản | Mục đích sử dụng |
|-----------|-----------|------------------|
| **EJS** | ^3.1.8 | Server-side templating engine |
| **Tailwind CSS** | ^3.2.6 | Utility-first CSS framework |
| **Vanilla JavaScript** | ES6+ | Client-side interactivity |
| **HTML5 Audio API** | - | Audio playback control |

### Authentication & Security:
| Công nghệ | Phiên bản | Mục đích sử dụng |
|-----------|-----------|------------------|
| **bcryptjs** | ^2.4.3 | Password hashing |
| **express-session** | ^1.17.3 | Session management |
| **connect-mongo** | ^4.6.0 | MongoDB session store |
| **express-validator** | ^6.14.3 | Input validation |

### File Handling & Utilities:
| Công nghệ | Phiên bản | Mục đích sử dụng |
|-----------|-----------|------------------|
| **Multer** | ^1.4.5 | File upload handling |
| **method-override** | ^3.0.0 | HTTP method override |
| **dotenv** | ^16.0.3 | Environment configuration |
| **cookie-parser** | ^1.4.7 | Cookie parsing |

### Development Tools:
| Công nghệ | Phiên bản | Mục đích sử dụng |
|-----------|-----------|------------------|
| **Nodemon** | ^2.0.22 | Development auto-restart |
| **Express-EJS-Layouts** | ^2.5.1 | Layout support for EJS |

---

## 🚀 TÍNH NĂNG CHÍNH

### 👨‍💼 Dành cho Admin:
#### 📝 Quản lý Listening Passages:
- ✅ Tạo, chỉnh sửa, xóa đoạn audio nghe
- ✅ Upload file audio (MP3, M4A, WAV)
- ✅ Thiết lập thời gian giới hạn cho từng passage
- ✅ Quản lý metadata và thông tin mô tả

#### ❓ Quản lý Câu hỏi (6 loại):
1. **Multiple Choice**: Câu hỏi trắc nghiệm 1 đáp án
2. **Multiple Answer**: Câu hỏi trắc nghiệm nhiều đáp án
3. **Sentence Completion**: Điền từ vào chỗ trống
4. **Matching**: Nối câu/từ với đáp án tương ứng
5. **Form Completion**: Điền form/bảng thông tin
6. **Map & Plan Labeling**: Gán nhãn trên bản đồ/sơ đồ

#### 📋 Quản lý Tests:
- ✅ Tạo bài test từ nhiều passages
- ✅ Cấu hình thời gian và điểm số
- ✅ Preview bài test trước khi publish
- ✅ Quản lý trạng thái published/draft

#### 📊 Analytics & Monitoring:
- ✅ Thống kê số lượng người dùng và bài test
- ✅ Theo dõi hiệu suất hệ thống
- ✅ Báo cáo chi tiết về kết quả học tập

### 👨‍🎓 Dành cho Người học:
#### 🎧 Trải nghiệm Luyện tập:
- ✅ **Auto Audio Switching**: Tự động chuyển audio khi cuộn trang
- ✅ **Multi-passage Tests**: Bài test với nhiều đoạn nghe
- ✅ **Real-time Feedback**: Phản hồi ngay lập tức
- ✅ **Progress Tracking**: Theo dõi tiến độ học tập

#### 📈 Quản lý Kết quả:
- ✅ Lưu trữ lịch sử làm bài
- ✅ Xem kết quả chi tiết từng câu
- ✅ Thống kê điểm số và xu hướng cải thiện
- ✅ So sánh hiệu suất qua thời gian

#### 🔐 Quản lý Tài khoản:
- ✅ Đăng ký/Đăng nhập an toàn
- ✅ Quản lý thông tin cá nhân
- ✅ Dashboard cá nhân với thống kê

### 🎨 Tính năng Giao diện:
- ✅ **Responsive Design**: Hoạt động mượt mà trên mọi thiết bị
- ✅ **Modern UI/UX**: Thiết kế hiện đại với Tailwind CSS
- ✅ **Intersection Observer**: Tự động phát audio khi đến passage
- ✅ **Loading States**: Feedback trực quan trong quá trình xử lý
- ✅ **Error Handling**: Xử lý lỗi thân thiện với người dùng

---


### Phần mềm bắt buộc:

#### 1. **Node.js** (>= 14.0.0)
```bash
# Kiểm tra phiên bản
node --version
npm --version
```

#### 2. **MongoDB** (>= 4.0)
Lựa chọn 1 trong 2:
- **MongoDB Community Server** (Local)
- **MongoDB Atlas** (Cloud - Khuyến nghị)

#### 3. **Git** (Tùy chọn)
Để clone repository và quản lý version

---

## 📥 HƯỚNG DẪN CÀI ĐẶT

### Bước 1: Cài đặt Node.js

#### Windows:
1. Truy cập https://nodejs.org/
2. Tải phiên bản **LTS** (Long Term Support)
3. Chạy file installer và làm theo hướng dẫn
4. Khởi động lại máy tính

#### macOS:
```bash
# Sử dụng Homebrew (khuyến nghị)
brew install node

# Hoặc tải trực tiếp từ nodejs.org
```

#### Linux (Ubuntu/Debian):
```bash
# Cập nhật package manager
sudo apt update

# Cài đặt Node.js và npm
sudo apt install nodejs npm

# Kiểm tra phiên bản
node --version
npm --version
```

### Bước 2: Cài đặt MongoDB

#### Tùy chọn A: MongoDB Local
**Windows:**
1. Truy cập https://www.mongodb.com/try/download/community
2. Tải MongoDB Community Server
3. Cài đặt với option "Install MongoDB as a Service"
4. Khởi động MongoDB service

**macOS:**
```bash
# Sử dụng Homebrew
brew tap mongodb/brew
brew install mongodb-community

# Khởi động MongoDB
brew services start mongodb-community
```

**Linux (Ubuntu):**
```bash
# Import MongoDB public GPG key
wget -qO - https://www.mongodb.org/static/pgp/server-6.0.asc | sudo apt-key add -

# Tạo source list file
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/6.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-6.0.list

# Cài đặt MongoDB
sudo apt update
sudo apt install -y mongodb-org

# Khởi động MongoDB
sudo systemctl start mongod
sudo systemctl enable mongod
```

#### Tùy chọn B: MongoDB Atlas (Cloud - Khuyến nghị)
1. Đăng ký tại https://www.mongodb.com/atlas
2. Tạo cluster miễn phí (M0)
3. Thiết lập database user và whitelist IP
4. Lấy connection string

### Bước 3: Tải mã nguồn

#### Từ Git Repository:
```bash
git clone [URL_REPOSITORY]
cd listening-practice-system
```

#### Từ file ZIP:
1. Tải và giải nén file ZIP
2. Mở Command Prompt/Terminal tại thư mục dự án

### Bước 4: Cài đặt Dependencies

```bash
# Cài đặt các package cần thiết
npm install
```

**Quá trình này sẽ cài đặt:**
- Express.js và các middleware
- Mongoose cho MongoDB integration
- EJS cho templating
- Tailwind CSS cho styling
- Bcrypt cho password hashing
- Multer cho file uploads
- Và nhiều dependencies khác...

---

## ▶️ CÁCH CHẠY CHƯƠNG TRÌNH

### Bước 1: Cấu hình Environment

Tạo file `.env` trong thư mục gốc:

```env
# Database Configuration
MONGODB_URI=mongodb://localhost:27017/listening-practice
# Hoặc nếu dùng MongoDB Atlas:
# MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/listening-practice

# Session Configuration
SESSION_SECRET=your-very-secure-secret-key-change-this

# Server Configuration
PORT=3000
NODE_ENV=development

# Optional: Upload Configuration
UPLOAD_MAX_SIZE=50mb
AUDIO_FORMATS=mp3,m4a,wav
```

**⚠️ Lưu ý quan trọng:**
- Thay đổi `SESSION_SECRET` thành một chuỗi phức tạp và bảo mật
- Nếu sử dụng MongoDB Atlas, cập nhật `MONGODB_URI` với connection string của bạn

### Bước 2: Khởi động Database

#### MongoDB Local:
```bash
# Windows (nếu cài như service sẽ tự động chạy)
net start MongoDB

# macOS
brew services start mongodb-community

# Linux
sudo systemctl start mongod
```

#### MongoDB Atlas:
- Không cần khởi động, database cloud luôn sẵn sàng
- Đảm bảo whitelist IP của bạn trong Atlas dashboard

### Bước 3: Build CSS (Nếu cần)

```bash
# Build Tailwind CSS
npm run build:css
```

### Bước 4: Khởi động ứng dụng

#### Development Mode (Khuyến nghị cho development):
```bash
npm run dev
```

**Tính năng Development Mode:**
- Auto-restart khi có thay đổi code
- Detailed error logging
- Hot reload cho CSS

#### Production Mode:
```bash
npm start
```

### Bước 5: Xác minh hoạt động

Khi khởi động thành công, bạn sẽ thấy:
```
Connected to MongoDB
Server running at http://localhost:3000
```

**Truy cập ứng dụng:**
- Mở trình duyệt và truy cập: `http://localhost:3000`
- Trang chủ hệ thống sẽ hiển thị

### Tạo tài khoản Admin đầu tiên:

1. Truy cập: `http://localhost:3000/auth/register`
2. Đăng ký tài khoản với thông tin admin
3. Sau đó cập nhật role trong database:

```bash
# Kết nối MongoDB
mongosh
use listening-practice

# Cập nhật user thành admin
db.users.updateOne(
  { username: "your-admin-username" },
  { $set: { role: "admin" } }
)
```

---

## 📁 CẤU TRÚC DỰ ÁN

```
listening-practice-system/
├── 📄 app.js                      # Entry point của ứng dụng
├── 📄 package.json                # Dependencies và scripts
├── 📄 .env                        # Environment configuration
├── 📄 tailwind.config.js          # Tailwind CSS configuration
├── 📄 README.md                   # Tài liệu dự án (file này)
│
├── 📂 bin/
│   └── 📄 www.js                  # Server startup script
│
├── 📂 config/                     # Cấu hình hệ thống
│   ├── 📄 database.js             # MongoDB connection
│   ├── 📄 routes.js               # Route configuration
│   ├── 📄 session.js              # Session configuration
│   ├── 📄 view.js                 # View engine setup
│   ├── 📄 errorHandler.js         # Global error handling
│   └── 📄 methodOverride.js       # HTTP method override
│
├── 📂 controllers/                # MVC Controllers
│   ├── 📄 adminController.js      # Admin functionality
│   ├── 📄 authController.js       # Authentication logic
│   └── 📄 userController.js       # User functionality
│
├── 📂 middleware/                 # Express middleware
│   ├── 📄 auth.js                 # Authentication middleware
│   └── 📄 logUserStatus.js        # User activity logging
│
├── 📂 models/                     # Mongoose models
│   ├── 📄 User.js                 # User accounts
│   ├── 📄 ListeningPassage.js     # Audio passages
│   ├── 📄 Question.js             # Questions (all types)
│   ├── 📄 Test.js                 # Tests with passages
│   └── 📄 UserAttempt.js          # Test attempt records
│
├── 📂 routes/                     # Express routes
│   ├── 📄 auth.js                 # Authentication routes
│   ├── 📄 user.js                 # User routes
│   ├── 📄 practice.js             # Practice routes
│   └── 📄 admin.js                # Admin routes
│
├── 📂 views/                      # EJS templates
│   ├── 📂 layouts/                # Layout templates
│   │   └── 📄 main.ejs           # Main layout
│   ├── 📂 auth/                   # Authentication views
│   │   ├── 📄 login.ejs          # Login page
│   │   └── 📄 register.ejs       # Registration page
│   ├── 📂 user/                   # User-specific views
│   │   ├── 📄 dashboard.ejs      # User dashboard
│   │   ├── 📄 practice-tests.ejs # Test listing
│   │   ├── 📄 practice-attempt.ejs # Test taking interface
│   │   ├── 📄 practice-results.ejs # Test results
│   │   └── 📄 history.ejs        # Test history
│   ├── 📂 admin/                  # Admin-specific views
│   │   ├── 📄 dashboard.ejs      # Admin dashboard
│   │   ├── 📂 passages/          # Passage management
│   │   ├── 📂 questions/         # Question management
│   │   ├── 📂 tests/             # Test management
│   │ 
│   ├── 📄 index.ejs              # Homepage
│   └── 📄 error.ejs              # Error page
│
├── 📂 public/                     # Static assets
│   ├── 📂 css/                   # Stylesheets
│   │   ├── 📄 tailwind.css       # Tailwind source
│   │   └── 📄 styles.css         # Compiled CSS
│   ├── 📂 js/                    # Client-side JavaScript
│   │   └── 📂 admin/             # Admin-specific scripts
│   └── 📂 uploads/               # Uploaded files
│       ├── 📂 audio/             # Audio files (MP3, M4A)
│       └── 📂 images/            # Image files
│
└── 📂 utils/                      # Utility functions
    ├── 📄 audioUtils.js          # Audio processing utilities
    ├── 📄 saveUserAttempt.js     # Save test attempts
    └── 📄 scoreConverter.js      # Score calculations
```

### Giải thích các thành phần chính:

#### 🔧 Config Layer:
- **database.js**: Kết nối và cấu hình MongoDB
- **routes.js**: Định tuyến các routes chính
- **session.js**: Cấu hình session và authentication

#### 🎮 Controller Layer:
- **adminController.js**: Xử lý logic admin (CRUD passages, tests...)
- **authController.js**: Xử lý đăng nhập, đăng ký, logout
- **userController.js**: Xử lý logic user (practice, results...)

#### 🗄️ Model Layer:
- **User.js**: Schema người dùng với roles
- **ListeningPassage.js**: Schema đoạn audio nghe
- **Question.js**: Schema câu hỏi (6 loại khác nhau)
- **Test.js**: Schema bài test (tập hợp passages + questions)
- **UserAttempt.js**: Schema lưu kết quả làm bài

#### 🚪 Route Layer:
- **auth.js**: Routes authentication (/auth/login, /auth/register...)
- **user.js**: Routes người dùng (/user/dashboard, /user/history...)
- **practice.js**: Routes luyện tập (/user/practice/...)
- **admin.js**: Routes admin (/admin/passages, /admin/tests...)

---

## 🌐 API VÀ ROUTES

### Authentication Routes (`/auth`)
| Method | Endpoint | Mô tả | Middleware |
|--------|----------|-------|------------|
| GET | `/auth/login` | Hiển thị trang đăng nhập | - |
| POST | `/auth/login` | Xử lý đăng nhập | Validation |
| GET | `/auth/register` | Hiển thị trang đăng ký | - |
| POST | `/auth/register` | Xử lý đăng ký | Validation |
| POST | `/auth/logout` | Đăng xuất | - |

### User Routes (`/user`)
| Method | Endpoint | Mô tả | Middleware |
|--------|----------|-------|------------|
| GET | `/user/dashboard` | Dashboard người dùng | RequireAuth |
| GET | `/user/history` | Lịch sử làm bài | RequireAuth |
| GET | `/user/practice` | Danh sách bài luyện tập | - |
| GET | `/user/practice/:testId` | Bắt đầu làm bài test | - |
| POST | `/user/practice/:testId/submit` | Nộp bài test | - |
| GET | `/user/practice-results/:attemptId` | Xem kết quả chi tiết | - |

### Admin Routes (`/admin`)
| Method | Endpoint | Mô tả | Middleware |
|--------|----------|-------|------------|
| GET | `/admin/dashboard` | Dashboard admin | RequireAuth + RequireAdmin |
| GET | `/admin/passages` | Quản lý passages | RequireAuth + RequireAdmin |
| POST | `/admin/passages/create` | Tạo passage mới | RequireAuth + RequireAdmin |
| PUT | `/admin/passages/:id` | Cập nhật passage | RequireAuth + RequireAdmin |
| DELETE | `/admin/passages/:id` | Xóa passage | RequireAuth + RequireAdmin |
| GET | `/admin/questions` | Quản lý câu hỏi | RequireAuth + RequireAdmin |
| POST | `/admin/questions/create` | Tạo câu hỏi mới | RequireAuth + RequireAdmin |
| GET | `/admin/tests` | Quản lý tests | RequireAuth + RequireAdmin |
| POST | `/admin/tests/create` | Tạo test mới | RequireAuth + RequireAdmin |
| GET | `/admin/tests/preview/:id` | Preview test | RequireAuth + RequireAdmin |

### Practice Routes (`/user/practice`)
| Method | Endpoint | Mô tả | Middleware |
|--------|----------|-------|------------|
| GET | `/user/practice/tests` | API lấy danh sách tests | - |
| GET | `/user/practice/:testId` | Trang làm bài test | - |
| POST | `/user/practice/:testId/submit` | API submit bài test | - |
| GET | `/user/practice-results/:testId` | Trang kết quả test | - |

### File Upload Endpoints
| Method | Endpoint | Mô tả | Middleware |
|--------|----------|-------|------------|
| POST | `/admin/upload/audio` | Upload file audio | RequireAuth + RequireAdmin + Multer |
| POST | `/admin/upload/image` | Upload file image | RequireAuth + RequireAdmin + Multer |

---

## 📱 DEMO VÀ SCREENSHOTS

### 🏠 Trang chủ
- Giao diện landing page hiện đại
- Gradient backgrounds với floating shapes
- Call-to-action buttons rõ ràng
- Responsive design cho mobile

### 👨‍💼 Admin Dashboard
- Thống kê tổng quan (Users, Tests, Passages, Questions)
- Charts và analytics
- Quick actions panel
- Recent activity logs

### 📝 Quản lý Passages
- Danh sách passages với search/filter
- Upload audio files với progress bar
- Preview audio player
- Bulk actions (delete, activate/deactivate)

### ❓ Tạo câu hỏi
- Multi-step form cho 6 loại câu hỏi
- Live preview
- Drag & drop cho matching questions
- Rich text editor cho question text

### 🎧 Interface làm bài
- Auto-switching audio player
- Progress indicator
- Time counter
- Smooth scrolling between passages
- Real-time answer saving

### 📊 Kết quả chi tiết
- Score breakdown by question type
- Correct/incorrect answers highlight
- Time spent per question
- Performance analytics

---

## 📖 HƯỚNG DẪN SỬ DỤNG

### Dành cho Admin:

#### 1. Tạo Listening Passage:
1. Login với tài khoản admin
2. Vào `Admin Dashboard` → `Manage Passages`
3. Click `Create New Passage`
4. Upload file audio và điền thông tin
5. Set time limit và save

#### 2. Tạo câu hỏi:
1. Chọn passage đã tạo
2. Click `Add Questions`
3. Chọn loại câu hỏi (Multiple Choice, Matching, v.v.)
4. Điền nội dung câu hỏi và đáp án
5. Set điểm số và thứ tự

#### 3. Tạo Test:
1. Vào `Admin Dashboard` → `Manage Tests`
2. Click `Create New Test`
3. Chọn passages và questions
4. Cấu hình time limit và total score
5. Preview và publish

### Dành cho Người học:

#### 1. Đăng ký/Đăng nhập:
1. Truy cập trang chủ
2. Click `Sign Up` hoặc `Login`
3. Điền thông tin và xác nhận

#### 2. Làm bài luyện tập:
1. Vào `Practice Tests`
2. Chọn bài test muốn làm
3. Click `Start Test`
4. Nghe audio và trả lời câu hỏi
5. Submit khi hoàn thành

#### 3. Xem kết quả:
1. Sau khi submit sẽ redirect đến Results page
2. Xem điểm số và phân tích chi tiết
3. Check History để xem các lần làm bài trước

---