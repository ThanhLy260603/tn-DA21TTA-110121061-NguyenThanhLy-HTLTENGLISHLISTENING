const mongoose = require('mongoose');
require('./config/database');
const Test = require('./models/Test');

async function checkTestData() {
  try {
    console.log('Connecting to database...');
    
    // Lấy một test mẫu để kiểm tra cấu trúc dữ liệu
    const test = await Test.findOne()
      .populate({
        path: 'passages',
        populate: [
          { path: 'passageId' },
          { path: 'questions' }
        ]
      });
    
    if (test) {
      console.log('=== TEST STRUCTURE ===');
      console.log('Test ID:', test._id);
      console.log('Test Title:', test.title);
      console.log('Number of passages:', test.passages?.length || 0);
      
      if (test.passages && test.passages.length > 0) {
        console.log('\n=== PASSAGES ===');
        test.passages.forEach((passage, index) => {
          console.log(`Passage ${index}: ${passage.passageId?.title || 'No title'}`);
          console.log(`  Questions count: ${passage.questions?.length || 0}`);
          
          if (passage.questions && passage.questions.length > 0) {
            console.log('  First question structure:');
            const firstQ = passage.questions[0];
            console.log('    ID:', firstQ._id);
            console.log('    Type:', firstQ.questionType);
            console.log('    Text:', firstQ.questionText?.substring(0, 100) + '...');
            console.log('    Has options:', !!firstQ.options);
            console.log('    Has formFields:', !!firstQ.formFields);
            console.log('    Has matchingItems:', !!firstQ.matchingItems);
            
            // Kiểm tra chi tiết formFields nếu có
            if (firstQ.formFields) {
              console.log('    formFields type:', typeof firstQ.formFields);
              console.log('    formFields isArray:', Array.isArray(firstQ.formFields));
              console.log('    formFields keys:', Object.keys(firstQ.formFields));
            }
          }
        });
      }
      
      // Kiểm tra xem có trường questions trực tiếp trong test không
      console.log('\n=== DIRECT TEST QUESTIONS ===');
      console.log('test.questions exists:', !!test.questions);
      console.log('test.questions length:', test.questions?.length || 0);
      
      // Tổng số câu hỏi từ tất cả passages
      let totalQuestions = 0;
      if (test.passages) {
        test.passages.forEach(passage => {
          if (passage.questions) {
            totalQuestions += passage.questions.length;
          }
        });
      }
      console.log('Total questions from all passages:', totalQuestions);
      
    } else {
      console.log('No test found in database');
    }
    
    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

checkTestData(); 