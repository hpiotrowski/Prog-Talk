const Topic = require('../schemas/Topic');
const TopicBlock = require('../schemas/TopicBlock');

async function checkTopicBlock(req, res, next) {
    try {
        const topic = await Topic.findById(req.params.id).select('ancestors');
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found' });
        }

        const topicPathIds = [topic._id, ...topic.ancestors].map((id) => id.toString());

        const blocks = await TopicBlock.find({
            userId: req.user.id,
            isActive: true,
            topicId: { $in: [topic._id, ...topic.ancestors] },
        });

        for (const block of blocks) {
            const allowed = (block.allowedTopicIds || []).some((id) =>
                topicPathIds.includes(id.toString())
            );
            if (!allowed) {
                return res.status(403).json({ message: 'User is blocked in this topic' });
            }
        }

        next();
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
}

module.exports = checkTopicBlock;
