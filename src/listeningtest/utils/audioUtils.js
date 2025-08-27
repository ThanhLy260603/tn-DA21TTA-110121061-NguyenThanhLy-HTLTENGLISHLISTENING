const fs = require('fs').promises;
const path = require('path');

// Check if audio file is valid
async function isValidAudioFile(filePath) {
  try {
    const data = await fs.readFile(filePath);
    
    if (data.length === 0) {
      return { valid: false, reason: 'File is empty' };
    }
    
    if (data.length < 1024) {
      return { valid: false, reason: 'File too small to be valid audio' };
    }
    
    // Check file headers
    const header = data.slice(0, 12).toString('hex').toUpperCase();
    
    // Audio format signatures
    const formats = {
      mp3: header.startsWith('494433') || header.startsWith('FFFB') || header.startsWith('FFF3'),
      m4a: header.includes('667479704D344120') || header.includes('66747970'),
      wav: header.startsWith('52494646') && header.includes('57415645'),
      ogg: header.startsWith('4F676753')
    };
    
    const validFormat = Object.keys(formats).find(format => formats[format]);
    
    if (!validFormat) {
      return { valid: false, reason: 'Unrecognized audio format' };
    }
    
    return { valid: true, format: validFormat, size: data.length };
    
  } catch (error) {
    return { valid: false, reason: `Cannot read file: ${error.message}` };
  }
}

// Get audio file info
async function getAudioFileInfo(filePath) {
  try {
    const stats = await fs.stat(filePath);
    const validation = await isValidAudioFile(filePath);
    
    return {
      path: filePath,
      name: path.basename(filePath),
      size: stats.size,
      created: stats.birthtime,
      modified: stats.mtime,
      ...validation
    };
  } catch (error) {
    return {
      path: filePath,
      name: path.basename(filePath),
      valid: false,
      reason: `File access error: ${error.message}`
    };
  }
}

// Clean audio filename for safe usage
function sanitizeAudioFilename(filename) {
  // Remove special characters and spaces
  return filename
    .replace(/[^a-zA-Z0-9.-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

// Generate safe audio filename
function generateAudioFilename(originalName) {
  const ext = path.extname(originalName).toLowerCase();
  const baseName = path.basename(originalName, ext);
  const sanitizedBase = sanitizeAudioFilename(baseName);
  const timestamp = Date.now();
  const randomId = Math.round(Math.random() * 1E9);
  
  return `${timestamp}-${randomId}-${sanitizedBase}${ext}`;
}

module.exports = {
  isValidAudioFile,
  getAudioFileInfo,
  sanitizeAudioFilename,
  generateAudioFilename
}; 