const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../schemas/User');

const email = process.argv[2];

if (!email) {
    console.error('Usage: node exam_make_admin.js <email>');
    process.exit(1);
}

async function makeAdmin() {
    try {

        const uri = process.env.MONGODB_URI.replace('progtalk-mongodb', '127.0.0.1');

        await mongoose.connect(uri);

        const user = await User.findOne({ email: email });
        if (!user) {
            console.error(`User not found: ${email}`);
            process.exit(1);
        }

        user.role = 'admin';
        user.registrationStatus = 'approved';


        await user.save();
        console.log(`Success! User ${user.username} (${email}) is now an ADMIN.`);
        process.exit(0);

    } catch (error) {
        console.error(error);
        process.exit(1);
    }
}

makeAdmin();
