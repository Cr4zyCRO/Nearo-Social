// Configures multer for handling media file uploads (images and videos).
// Files are stored on disk under /uploads/<userId>/ using a timestamped filename
// to avoid collisions. The user folder is created on demand if it doesn't exist.
// Only image/* and video/* MIME types are accepted; other types are rejected.
// File size is capped at 10 MB per file.
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const uploadDir = path.join(__dirname, '../uploads');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Disk storage strategy: saves each file into a per-user subdirectory
// and generates a unique filename using the current timestamp + random suffix.
const storage = multer.diskStorage({
  destination: function (req, file, callback) {
    if (!req.user || !req.user.id) {
      return callback(new Error('User not authenticated for upload'), null);
    }

    const userFolder = path.join(uploadDir, req.user.id);

    if (!fs.existsSync(userFolder)) {
      fs.mkdirSync(userFolder, { recursive: true });
    }

    callback(null, userFolder);
  },
  filename: function (req, file, callback) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    callback(null, uniqueSuffix + path.extname(file.originalname));
  },
});

// Rejects any file that is not an image or video MIME type.
const fileFilter = (req, file, callback) => {
  if (
    file.mimetype.startsWith('image/') ||
    file.mimetype.startsWith('video/')
  ) {
    callback(null, true);
  } else {
    callback(new Error('Only images and videos are allowed!'), false);
  }
};

const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: fileFilter,
});

module.exports = upload;
