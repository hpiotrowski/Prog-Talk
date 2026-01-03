const express = require('express');
const router = express.Router();
const User = require('../schemas/User');
const isAdmin = require('../middleware/isAdmin');
const bcrypt = require('bcryptjs');
const requireAuth = require('../middleware/requireAuth');

router.get('/profile/:id', async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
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
        if (username !== undefined) user.username = username;
        await user.save();
        res.json({ message: 'Profile updated' });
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

router.post('/approve',isAdmin,async(req,res)=>{
    try {
        const user = await User.findById(req.body.userId);
        user.registrationStatus = 'approved';
        await user.save();
        res.json({ message: 'User approved' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/reject',isAdmin,async(req,res)=>{
    try {
        const user = await User.findById(req.body.userId);
        user.registrationStatus = 'rejected';
        await user.save();
        res.json({ message: 'User rejected' });
    } catch (error) {
        console.error('Error:', error);  
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/ban',isAdmin,async(req,res)=>{
    try {
        const user = await User.findById(req.body.userId);
        user.isBanned = true;
        user.bannedAt = new Date();
        user.bannedBy = req.user.id;
        await user.save();
        res.json({ message: 'User banned' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/unban',isAdmin,async(req,res)=>{
    try {
        const user = await User.findById(req.body.userId);
        user.isBanned = false;
        user.bannedAt = null;
        user.bannedBy = null;
        await user.save();
        res.json({ message: 'User unbanned' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});


module.exports = router;
