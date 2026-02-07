const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../schemas/User');
const Topic = require('../schemas/Topic');
const Post = require('../schemas/Post');
const Notification = require('../schemas/Notification');
const TopicBlock = require('../schemas/TopicBlock');
const TopicModerator = require('../schemas/TopicModerator');
const bcrypt = require('bcryptjs');


const PRESERVED_ADMIN_EMAIL = 'piotrowski.hubert04@gmail.com';
const PRESERVED_ADMIN_PASSWORD = 'admin';

async function resetDB() {
    try {
        if (!process.env.MONGODB_URI) {
            throw new Error('MONGODB_URI is missing in .env');
        }


        const uri = process.env.MONGODB_URI.replace('progtalk-mongodb', '127.0.0.1');

        await mongoose.connect(uri);
        console.log('Connected to MongoDB');


        console.log('Cleaning collections...');
        await Promise.all([
            Topic.deleteMany({}),
            Post.deleteMany({}),
            Notification.deleteMany({}),
            TopicBlock.deleteMany({}),
            TopicModerator.deleteMany({})
        ]);
        console.log('All content deleted (Topics, Posts, etc).');


        const result = await User.deleteMany({ email: { $ne: PRESERVED_ADMIN_EMAIL } });
        console.log(`Deleted ${result.deletedCount} users.`);


        let admin = await User.findOne({ email: PRESERVED_ADMIN_EMAIL });
        if (!admin) {
            console.log('Admin not found, creating new one...');
            const hashedPassword = await bcrypt.hash(PRESERVED_ADMIN_PASSWORD, 10);
            admin = new User({
                email: PRESERVED_ADMIN_EMAIL,
                username: 'AdminHubert',
                password: hashedPassword,
                role: 'admin',
                registrationStatus: 'approved',
                isActive: true
            });
            await admin.save();
            console.log(`Admin created: ${PRESERVED_ADMIN_EMAIL} / ${PRESERVED_ADMIN_PASSWORD}`);
        } else {

            if (admin.role !== 'admin' || admin.registrationStatus !== 'approved') {
                admin.role = 'admin';
                admin.registrationStatus = 'approved';
                admin.isActive = true;
                await admin.save();
                console.log('Admin permissions fixed.');
            }
            console.log('Admin exists and preserving.');
        }

        console.log('--- DATABASE RESET COMPLETE ---');
        process.exit(0);

    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

resetDB();
