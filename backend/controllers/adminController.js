const express = require('express');
const router = express.Router();
const User = require('../schemas/User');
const isAdmin = require('../middleware/isAdmin');
const isApproved = require('../middleware/isApproved');
const Topic = require('../schemas/Topic');
const Post = require('../schemas/Post');
const Notification = require('../schemas/Notification');

router.get('/registrations', isAdmin, isApproved, async (req, res) => {
    try {
        const status = req.query.status || 'pending';
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
        const search = req.query.q || '';

        const filter = { registrationStatus: status };
        if (search) {
            const regex = new RegExp(search, 'i');//wyr refularne i=ignorowanie wielkosci
            filter.$or = [{ username: regex }, { email: regex }];
        }

        const [users, total] = await Promise.all([
            User.find(filter)
                .select('-password') //nie pobieraj hasla
                .sort({ createdAt: -1 }) //sortowanie po datie stworzenia
                .skip((page - 1) * limit)
                .limit(limit),
            User.countDocuments(filter),
        ]);
        res.json({ users, total, page, limit });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/registrations/:id/approve', isAdmin, isApproved, async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        user.registrationStatus = 'approved';
        user.isActive = true;
        user.approvedAt = new Date();
        user.approvedBy = req.user.id;
        await user.save();

        //powiadomienia
        const admins = await User.find({ role: 'admin' }).select('_id');
        const notifs = admins.map(admin => ({
            userId: admin._id,
            type: 'registration-approved',
            message: `User approved: ${user.username} (${user.email})`,
        }));
        await Notification.insertMany(notifs);

        const io = req.app.get('io');
        if (io) {
            io.to('admins').emit('admin:registration-approved', { username: user.username, email: user.email });
        }
        res.json({ message: 'User approved' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/registrations/:id/reject', isAdmin, isApproved, async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        user.registrationStatus = 'rejected';
        user.isActive = false;
        await user.save();

        //powiadomienia
        const admins = await User.find({ role: 'admin' }).select('_id');
        const notifs = admins.map(admin => ({
            userId: admin._id,
            type: 'registration-rejected',
            message: `User rejected: ${user.username} (${user.email})`,
        }));
        await Notification.insertMany(notifs);
        //socket
        const io = req.app.get('io');
        if (io) {
            io.to('admins').emit('admin:registration-rejected', { username: user.username, email: user.email });
        }
        res.json({ message: 'User rejected' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/users/:id/ban', isAdmin, isApproved, async (req, res) => {
    try {
        if (req.params.id === req.user.id) {
            return res.status(400).json({ message: 'You cannot ban yourself' });
        }
        const { reason } = req.body || {};
        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        if (user.role === 'admin') {
            return res.status(403).json({ message: 'Cannot ban an administrator' });
        }
        user.isBanned = true;
        user.bannedAt = new Date();
        user.bannedBy = req.user.id;
        user.banReason = reason || '';
        await user.save();


        res.json({ message: 'User banned' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/users/:id/unban', isAdmin, isApproved, async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        user.isBanned = false;
        user.bannedAt = null;
        user.bannedBy = null;
        user.banReason = '';
        await user.save();
        res.json({ message: 'User unbanned' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/stats', isAdmin, isApproved, async (req, res) => {
    try {
        const [usersCount, topicsCount, postsCount] = await Promise.all([
            User.countDocuments(),
            Topic.countDocuments(),
            Post.countDocuments(),
        ]);

        const topTopics = await Topic.aggregate([
            {
                $project: {
                    name: 1,
                    likesCount: { $size: { $ifNull: ['$likedBy', []] } }, //nowe pole
                },
            },
            { $sort: { likesCount: -1 } },
            { $limit: 5 },
        ]);

        res.json({
            usersCount,
            topicsCount,
            postsCount,
            topTopics,
        });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/topics', isAdmin, isApproved, async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);

        const [topics, total] = await Promise.all([
            Topic.find()
                .select('name isHidden isClosed createdAt')
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Topic.countDocuments(),
        ]);
        res.json({ topics, total, page, limit });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
