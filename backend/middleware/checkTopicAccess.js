const Topic = require('../schemas/Topic');
const User = require('../schemas/User');

//spradza ishidden
async function checkTopicAccess(req, res, next) {
    try {

        const topicId = req.params.id || req.body.topicId || req.params.parentId;

        if (!topicId) {

            return next();
        }

        const topic = await Topic.findById(topicId);
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found' });
        }


        req.topic = topic;

        if (!topic.isHidden) {
            return next();
        }


        const user = await User.findById(req.user.id).select('role');
        const isAdmin = user && user.role === 'admin';

        if (!isAdmin) {

            return res.status(403).json({ message: 'Topic is hidden' });
        }

        next();
    } catch (error) {
        console.error("Middleware checkTopicAccess error:", error);
        res.status(500).json({ error: 'Server error' });
    }
}

module.exports = checkTopicAccess;
