require('dotenv').config();
const bcrypt = require('bcryptjs');
const app = require('./src/app');
const connectDB = require('./src/config/db');
const User = require('./src/models/User');

const PORT = process.env.PORT || 5000;

/*async function ensureDemoUser() {
  const exists = await User.findOne({ email: 'demo@study.com' });
  if (!exists) {
    await User.create({
      name: 'Demo Student',
      email: 'demo@study.com',
      password: await bcrypt.hash('demo1234', 10),
    });
    console.log('Demo account created: demo@study.com / demo1234');
  }
}*/

connectDB().then(async () => {
  //await ensureDemoUser();
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
});