const path = require('path');
const mongoose = require('mongoose');
const User = require('../schemas/User');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--username') opts.username = argv[i + 1];
    if (arg === '--email') opts.email = argv[i + 1];
    if (arg === '--id') opts.id = argv[i + 1];
  }
  return opts;
}

async function run() {
  const mongoURI = process.env.MONGODB_URI;
  if (!mongoURI) {
    console.error('Missing MONGODB_URI in environment.');
    process.exit(1);
  }

  const { username, email, id } = parseArgs(process.argv.slice(2));
  const filter = username ? { username } : email ? { email } : id ? { _id: id } : null;
  if (!filter) {
    console.error('Usage: node backend/scripts/promote-admin.js --username <name> | --email <email> | --id <id>');
    process.exit(1);
  }

  await mongoose.connect(mongoURI);

  const user = await User.findOneAndUpdate(
    filter,
    { role: 'admin', registrationStatus: 'approved', isActive: true },
    { new: true }
  );

  if (!user) {
    console.error('User not found.');
    process.exit(1);
  }

  console.log(`Promoted user ${user.username} (${user._id}) to admin.`);
  await mongoose.disconnect();
}

run().catch((error) => {
  console.error('Error:', error);
  process.exit(1);
});
