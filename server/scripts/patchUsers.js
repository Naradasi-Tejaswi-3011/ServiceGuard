require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

mongoose.connect(process.env.MONGODB_URI).then(async () => {
  const hash = await bcrypt.hash('Demo@123', 10);

  const emailMap = [
    ['admin@serviceguard.in',   'admin@serviceguard.ai'],
    ['manager@serviceguard.in', 'manager@serviceguard.ai'],
    ['advisor@serviceguard.in', 'advisor@serviceguard.ai'],
    ['analyst@serviceguard.in', 'analyst@serviceguard.ai'],
  ];

  // Rename .in -> .ai and fix password
  for (const [oldEmail, newEmail] of emailMap) {
    const res = await User.updateOne(
      { email: oldEmail },
      { $set: { email: newEmail, passwordHash: hash } }
    );
    console.log(`${oldEmail} -> ${newEmail} | matched:${res.matchedCount} modified:${res.modifiedCount}`);
  }

  // Also fix password for any already-correct .ai emails
  const aiEmails = ['admin@serviceguard.ai','manager@serviceguard.ai','advisor@serviceguard.ai','analyst@serviceguard.ai'];
  const pwdFix = await User.updateMany(
    { email: { $in: aiEmails } },
    { $set: { passwordHash: hash } }
  );
  console.log('Password patch (.ai emails):', pwdFix.modifiedCount, 'updated');

  const allUsers = await User.find({}, 'email role');
  console.log('Current users:', allUsers.map(u => `${u.email} (${u.role})`).join(', '));
  process.exit(0);
}).catch(err => { console.error('Error:', err.message); process.exit(1); });
