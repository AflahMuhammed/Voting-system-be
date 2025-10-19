// voting-be/test-backend.js
const testBackend = async () => {
    try {
      console.log('🧪 Testing backend connection...');
      
      // Test health endpoint
      const healthResponse = await fetch('http://localhost:5001/api/health');
      const healthData = await healthResponse.json();
      console.log('✅ Health check:', healthData);
      
      // Test admin login
      console.log('\n🔐 Testing admin login...');
      const loginResponse = await fetch('http://localhost:5001/api/auth/login', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          email: 'admin@votingapp.com',
          password: 'admin123'
        })
      });
      
      console.log('📊 Login response status:', loginResponse.status);
      
      const loginData = await loginResponse.json();
      console.log('✅ Admin login test:', loginData);
      
      if (loginData.success) {
        console.log('🎉 SUCCESS: Backend is working correctly!');
        console.log('👤 Logged in user:', loginData.user);
      } else {
        console.log('❌ Login failed:', loginData.error);
      }
      
    } catch (error) {
      console.error('❌ Backend test failed:', error.message);
      console.log('💡 Make sure:');
      console.log('   1. Your backend server is running on port 5001');
      console.log('   2. MongoDB is running on localhost:27017');
      console.log('   3. The school_voting database exists');
    }
  };
  
  // Run the test
  testBackend();