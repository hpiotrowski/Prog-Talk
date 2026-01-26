const Topic = require('../schemas/Topic');
const User = require('../schemas/User');
const TopicBlock = require('../schemas/TopicBlock');

async function isMod(req, res, next) {
    try {
        if (!req.user || !req.user.id) {
            return res.status(401).json({ message: 'Unauthorized' });
        }


        const user = await User.findById(req.user.id).select('role');
        if (user && user.role === 'admin') {
            return next();
        }

        const topic = await Topic.findById(req.params.id).select('ancestors');
        if (!topic) return res.status(404).json({ message: 'Topic not found' });

        // Blocked users lose moderation rights
        const isBlocked = await TopicBlock.exists({
            topicId: { $in: [topic._id, ...topic.ancestors] },
            userId: req.user.id,
            isActive: true
        });

        if (isBlocked) {
            return res.status(403).json({ message: 'You have been blocked in this topic' });
        }

        const canModerate = await Topic.exists({
            _id: { $in: [topic._id, ...topic.ancestors] },
            moderators: req.user.id,
        });

        if (!canModerate) {
            return res.status(403).json({ message: 'You are not a moderator of this topic' });
        }
        next();
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
}

module.exports = isMod;
