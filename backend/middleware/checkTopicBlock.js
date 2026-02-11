const TopicBlock = require('../schemas/TopicBlock');
const User = require('../schemas/User');

async function checkTopicBlock(req, res, next) {
    try {

        if (!req.topic) return next();


        const user = await User.findById(req.user.id).select('role');
        if (user && user.role === 'admin') return next();

        const topic = req.topic;
        const ancestors = topic.ancestors || [];


        const block = await TopicBlock.findOne({
            topicId: { $in: [topic._id, ...ancestors] },
            userId: req.user.id,
            isActive: true
        });

        if (block) {

            const pathIds = [topic._id, ...ancestors].map(id => id.toString());
            const isAllowed = (block.allowedTopicIds || []).some(id => pathIds.includes(id.toString()));

            if (!isAllowed) {
                return res.status(403).json({
                    message: 'You have been blocked in this topic',
                    reason: block.reason
                });
            }
        }

        next();
    } catch (error) {
        console.error("Middleware checkTopicBlock error:", error);
        res.status(500).json({ error: 'Server error' });
    }
}

module.exports = checkTopicBlock;
