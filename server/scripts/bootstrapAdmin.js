const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const { ROLES } = require('../config/constants');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

const bootstrapAdmin = async () => {
  const name = process.env.BOOTSTRAP_ADMIN_NAME;
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL;
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  const dealershipId = process.env.BOOTSTRAP_ADMIN_DEALERSHIP_ID;

  if (!name || !email || !password || !dealershipId) {
    throw new Error(
      'Set BOOTSTRAP_ADMIN_NAME, BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_PASSWORD, and BOOTSTRAP_ADMIN_DEALERSHIP_ID.'
    );
  }
  if (password.length < 16) {
    throw new Error('BOOTSTRAP_ADMIN_PASSWORD must be at least 16 characters long.');
  }
  if (await User.exists({ role: ROLES.ADMIN })) {
    throw new Error('An administrator account already exists; bootstrap is only for initial setup.');
  }

  const user = await User.create({
    name: name.trim(),
    email: email.trim().toLowerCase(),
    passwordHash: password,
    role: ROLES.ADMIN,
    dealershipId: dealershipId.trim(),
  });

  console.log(`Initial administrator created for ${user.email}.`);
};

connectDB()
  .then(bootstrapAdmin)
  .catch((error) => {
    console.error('Administrator bootstrap failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
