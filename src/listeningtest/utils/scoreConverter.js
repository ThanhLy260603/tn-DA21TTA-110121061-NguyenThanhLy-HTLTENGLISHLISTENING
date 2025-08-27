/**
 * Chuyển đổi điểm từ thang 40 sang thang điểm IELTS Listening
 * @param {number} score - Điểm trên thang 40
 * @returns {number} - Điểm IELTS tương ứng
 */
function convertToIELTSScore(score) {
  // Bảng chuyển đổi điểm IELTS Listening
  const conversionTable = [
    { min: 39, max: 40, ielts: 9.0 },
    { min: 37, max: 38, ielts: 8.5 },
    { min: 35, max: 36, ielts: 8.0 },
    { min: 32, max: 34, ielts: 7.5 },
    { min: 30, max: 31, ielts: 7.0 },
    { min: 26, max: 29, ielts: 6.5 },
    { min: 23, max: 25, ielts: 6.0 },
    { min: 18, max: 22, ielts: 5.5 },
    { min: 16, max: 17, ielts: 5.0 },
    { min: 13, max: 15, ielts: 4.5 },
    { min: 11, max: 12, ielts: 4.0 },
    { min: 0, max: 10, ielts: 3.5 } // Dưới 11 điểm
  ];

  // Tìm band điểm IELTS tương ứng
  for (const range of conversionTable) {
    if (score >= range.min && score <= range.max) {
      return range.ielts;
    }
  }

  // Trường hợp điểm âm hoặc ngoài phạm vi
  return 0;
}

/**
 * Lấy mô tả mức độ theo điểm IELTS
 * @param {number} ieltsScore - Điểm IELTS
 * @returns {object} - Thông tin mô tả và màu sắc
 */
function getIELTSDescription(ieltsScore) {
  if (ieltsScore >= 8.5) {
    return {
      description: 'Xuất sắc',
      color: 'text-green-600',
      bgColor: 'bg-green-100'
    };
  } else if (ieltsScore >= 7.5) {
    return {
      description: 'Rất tốt',
      color: 'text-blue-600',
      bgColor: 'bg-blue-100'
    };
  } else if (ieltsScore >= 6.5) {
    return {
      description: 'Tốt',
      color: 'text-indigo-600',
      bgColor: 'bg-indigo-100'
    };
  } else if (ieltsScore >= 5.5) {
    return {
      description: 'Khá',
      color: 'text-yellow-600',
      bgColor: 'bg-yellow-100'
    };
  } else if (ieltsScore >= 4.5) {
    return {
      description: 'Trung bình',
      color: 'text-orange-600',
      bgColor: 'bg-orange-100'
    };
  } else {
    return {
      description: 'Cần cải thiện',
      color: 'text-red-600',
      bgColor: 'bg-red-100'
    };
  }
}

module.exports = {
  convertToIELTSScore,
  getIELTSDescription
}; 