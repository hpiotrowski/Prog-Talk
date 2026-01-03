const express = require('express');
const router = express.Router();
const Tag = require('../schemas/Tag');
const Topic = require('../schemas/Topic');
const User = require('../schemas/User');
const requireAuth = require('../middleware/requireAuth');
const isApproved = require('../middleware/isApproved');

async function canModerate(userId, topicId) {
    const topic = await Topic.findById(topicId).select('ancestors');
    if (!topic) return false;
    const exists = await Topic.exists({
        _id: { $in: [topic._id, ...topic.ancestors] },
        moderators: userId,
    });
    return !!exists;
}

router.get('/', requireAuth, isApproved, async (req, res) => {
    try {
        const { topicId } = req.query;
        const filter = topicId ? { topicId } : {};
        const tags = await Tag.find(filter).sort({ name: 1 });
        res.json({ tags });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/', requireAuth, isApproved, async (req, res) => {
    try {
        const { name, description, topicId } = req.body;
        if (!name) {
            return res.status(400).json({ message: 'name is required' });
        }

        if (topicId) {
            const ok = await canModerate(req.user.id, topicId);
            if (!ok) {
                return res.status(403).json({ message: 'Forbidden' });
            }
        } else {
            const currentUser = await User.findById(req.user.id).select('role');
            if (!currentUser || currentUser.role !== 'admin') {
                return res.status(403).json({ message: 'Admin only' });
            }
        }

        const tag = new Tag({
            name,
            description: description || '',
            topicId: topicId || null,
            createdBy: req.user.id,
        });
        await tag.save();
        res.status(201).json(tag);
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

router.patch('/:id', requireAuth, isApproved, async (req, res) => {
    try {
        const tag = await Tag.findById(req.params.id);
        if (!tag) {
            return res.status(404).json({ message: 'Tag not found' });
        }

        const currentUser = await User.findById(req.user.id).select('role');
        if (!currentUser) {
            return res.status(404).json({ message: 'User not found' });
        }
        const isOwner = tag.createdBy.toString() === req.user.id;
        if (!isOwner && currentUser.role !== 'admin') {
            return res.status(403).json({ message: 'Forbidden' });
        }

        const { name, description } = req.body;
        if (name !== undefined) tag.name = name;
        if (description !== undefined) tag.description = description;
        await tag.save();
        res.json(tag);
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

router.delete('/:id', requireAuth, isApproved, async (req, res) => {
    try {
        const tag = await Tag.findById(req.params.id);
        if (!tag) {
            return res.status(404).json({ message: 'Tag not found' });
        }
        const currentUser = await User.findById(req.user.id).select('role');
        const isOwner = tag.createdBy.toString() === req.user.id;
        if (!isOwner && currentUser.role !== 'admin') {
            return res.status(403).json({ message: 'Forbidden' });
        }

        await tag.deleteOne();
        res.json({ message: 'Tag deleted' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
