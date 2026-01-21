const express = require('express');
const router = express.Router();
const Tag = require('../schemas/Tag');
const requireAuth = require('../middleware/requireAuth');
const isAdmin = require('../middleware/isAdmin');
const isApproved = require('../middleware/isApproved');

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

router.post('/', requireAuth, isApproved, isAdmin, async (req, res) => {
    try {
        const { name, topicId } = req.body;
        if (!name) {
            return res.status(400).json({ message: 'name is required' });
        }

        const tag = new Tag({
            name,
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

router.patch('/:id', requireAuth, isApproved, isAdmin, async (req, res) => {
    try {
        const tag = await Tag.findById(req.params.id);
        if (!tag) {
            return res.status(404).json({ message: 'Tag not found' });
        }

        const { name } = req.body;
        if (name !== undefined) tag.name = name;
        await tag.save();
        res.json(tag);
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

router.delete('/:id', requireAuth, isApproved, isAdmin, async (req, res) => {
    try {
        const tag = await Tag.findById(req.params.id);
        if (!tag) {
            return res.status(404).json({ message: 'Tag not found' });
        }

        await tag.deleteOne();
        res.json({ message: 'Tag deleted' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
