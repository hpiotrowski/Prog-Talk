const express = require('express');
const router = express.Router();
const User = require('../schemas/User');
const isAdmin = require('../middleware/isAdmin');
const isApproved = require('../middleware/isApproved');
const Topic = require('../schemas/Topic');
const Post = require('../schemas/Post');

router.get('/registrations', isAdmin, isApproved, async (req, res) => {
    try {
        const status = req.query.status || 'pending';
        const users = await User.find({ registrationStatus: status }).select('-password');
        res.json({ users });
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
        const io = req.app.get('io')
        if (io) {
            io.to('admins').emit('admin:registration-approved', { username: user.username, email: user.email })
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
        res.json({ message: 'User rejected' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/users/:id/ban', isAdmin, isApproved, async (req, res) => {
    try {
        const { reason } = req.body || {};
        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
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
                    likesCount: { $size: { $ifNull: ['$likedBy', []] } },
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

module.exports = router;
