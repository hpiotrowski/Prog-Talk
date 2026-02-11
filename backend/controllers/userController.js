const express = require('express');
const router = express.Router();
const User = require('../schemas/User');
const isAdmin = require('../middleware/isAdmin');
const bcrypt = require('bcryptjs');
const requireAuth = require('../middleware/requireAuth');

router.get('/profile/:id', requireAuth, async (req, res) => {
    try {
        const user = await User.findById(req.params.id).select('-password');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.json(user);
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

router.patch('/profile/:id', requireAuth, async (req, res) => {
    try {
        if (req.user.id !== req.params.id) {
            const currentUser = await User.findById(req.user.id).select('role');
            if (!currentUser || currentUser.role !== 'admin') {
                return res.status(403).json({ message: 'Forbidden' });
            }
        }

        const { username } = req.body;
        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        if (username !== undefined) {

            if (username !== user.username) {
                const exist = await User.findOne({ username });
                if (exist) {
                    return res.status(409).json({ message: 'Username already taken' });
                }
                user.username = username;
            }
        }
        await user.save();
        res.json({ message: 'Profile updated', user: { id: user.id, username: user.username, email: user.email } });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

router.patch('/password', requireAuth, async (req, res) => {
    try {
        const { oldPassword, newPassword } = req.body;
        if (!oldPassword || !newPassword) {
            return res.status(400).json({ message: 'oldPassword and newPassword are required' });
        }

        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const ok = await bcrypt.compare(oldPassword, user.password);
        if (!ok) {
            return res.status(400).json({ message: 'Invalid password' });
        }

        user.password = await bcrypt.hash(newPassword, 10);
        await user.save();
        res.json({ message: 'Password updated' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});


router.get('/search', requireAuth, async (req, res) => {
    try {
        const { q } = req.query;
        if (!q || q.length < 2) return res.json([]);

        const users = await User.find({
            username: { $regex: q, $options: 'i' }
        })
            .select('_id username email')
            .limit(10)
            .lean();

        res.json(users);
    } catch (error) {
        console.error('Search error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
