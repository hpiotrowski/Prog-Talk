const express = require('express');
const router = express.Router();
const Notification = require('../schemas/Notification');
const requireAuth = require('../middleware/requireAuth');
const isApproved = require('../middleware/isApproved');


router.get('/', requireAuth, isApproved, async (req, res) => {
    try {
        const notifications = await Notification.find({ userId: req.user.id })
            .sort({ createdAt: -1 })
            .limit(50);
        res.json(notifications);
    } catch (error) {
        console.error('Error fetching notifications:', error);
        res.status(500).json({ error: 'Server error' });
    }
});


router.patch('/:id/read', requireAuth, isApproved, async (req, res) => {
    try {
        const notification = await Notification.findOne({ _id: req.params.id, userId: req.user.id });
        if (!notification) {
            return res.status(404).json({ message: 'Notification not found' });
        }
        notification.isRead = true;
        await notification.save();
        res.json(notification);
    } catch (error) {
        console.error('Error marking read:', error);
        res.status(500).json({ error: 'Server error' });
    }
});


router.post('/mark-all-read', requireAuth, isApproved, async (req, res) => {
    try {
        await Notification.updateMany({ userId: req.user.id, isRead: false }, { isRead: true });
        res.json({ message: 'All marked as read' });
    } catch (error) {
        console.error('Error marking all read:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
