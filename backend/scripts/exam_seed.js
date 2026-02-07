const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../schemas/User');
const Topic = require('../schemas/Topic');
const Post = require('../schemas/Post');
const TopicModerator = require('../schemas/TopicModerator');
const bcrypt = require('bcryptjs');

async function seedData() {
    try {

        const uri = process.env.MONGODB_URI.replace('progtalk-mongodb', '127.0.0.1');

        await mongoose.connect(uri);
        console.log('Connected to MongoDB');


        const admin = await User.findOne({ role: 'admin' });
        if (!admin) {
            console.error('Run exam_reset_db.js first to create admin!');
            process.exit(1);
        }

        console.log('Creating users...');
        const passwordHash = await bcrypt.hash('user123', 10);
        const users = [];

        for (let i = 1; i <= 10; i++) {
            let u = await User.findOne({ email: `user${i}@test.com` });
            if (!u) {
                u = await User.create({
                    username: `User${i}`,
                    email: `user${i}@test.com`,
                    password: passwordHash,
                    role: 'user',
                    registrationStatus: 'approved',
                    isActive: true
                });
            }
            users.push(u);
        }
        console.log(`Created/Found ${users.length} users.`);

        const user1 = users[0];
        const user2 = users[1];
        const user3 = users[2];


        console.log('Creating Root Topics...');
        const rootTopicsData = [
            { name: 'Programowanie Ogólne', creator: user1 },
            { name: 'Web Development', creator: user2 },
            { name: 'DevOps & Chmura', creator: user3 },
            { name: 'Mobile Development', creator: user1 },
            { name: 'Sztuczna Inteligencja', creator: user2 },
            { name: 'Cyberbezpieczeństwo', creator: user3 },
            { name: 'Kariera IT', creator: user1 }
        ];

        const createdRoots = [];
        for (const t of rootTopicsData) {
            const topic = await Topic.create({
                name: t.name,
                description: `Dyskusje o ${t.name}`,
                creator: t.creator._id,
                moderators: [t.creator._id],
                mainModerator: t.creator._id,
                ancestors: []
            });
            createdRoots.push(topic);
        }

        const progTopic = createdRoots[0];


        progTopic.moderators.push(user2._id);
        await progTopic.save();

        await TopicModerator.create({
            topicId: progTopic._id,
            userId: user2._id,
            promotedBy: user1._id
        });
        console.log(`Added extra moderator User2 (Marek) to 'Programowanie Ogólne'`);



        console.log('Creating Hierarchy...');


        const javaTopic = await Topic.create({
            name: 'Java',
            description: 'Język Java',
            creator: user2._id,
            parentId: progTopic._id,
            ancestors: [progTopic._id],
            moderators: [user2._id, user3._id],
            mainModerator: user2._id
        });


        await TopicModerator.create({
            topicId: javaTopic._id,
            userId: user3._id,
            promotedBy: user2._id
        });


        const springTopic = await Topic.create({
            name: 'Spring',
            description: 'Framework Spring',
            creator: user3._id,
            parentId: javaTopic._id,
            ancestors: [progTopic._id, javaTopic._id],
            moderators: [user3._id],
            mainModerator: user3._id
        });


        console.log('Creating Posts (sequential with delay)...');

        for (let i = 1; i <= 12; i++) {
            const author = users[i % 10];


            await new Promise(resolve => setTimeout(resolve, 100));

            await Post.create({
                title: `Problem z Javą nr ${i}`,
                content: `Mam problem z kodem nr ${i}.`,
                authorId: author._id,
                topicId: javaTopic._id,
                code: `System.out.println("Hello World ${i}");`
            });
        }


        await new Promise(r => setTimeout(r, 100));
        await Post.create({ title: 'Jaki framework frontendowy?', content: 'Vue czy React?', authorId: user1._id, topicId: createdRoots[1]._id });

        await new Promise(r => setTimeout(r, 100));
        await Post.create({ title: 'Docker vs Kubernetes', content: 'Co na start?', authorId: user2._id, topicId: createdRoots[2]._id });

        console.log('--- SEED COMPLETE ---');
        console.log('Topics: Programowanie (Mods: Janek, Marek), Web Dev, DevOps...');
        console.log('Hierarchy: Java (Mods: Marek, Ania) -> Spring (Mod: Ania)');
        console.log('Posts: 12 in Java + randoms');

        process.exit(0);
    } catch (error) {
        console.error(error);
        process.exit(1);
    }
}

seedData();
