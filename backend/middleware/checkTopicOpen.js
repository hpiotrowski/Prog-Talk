function checkTopicOpen(req, res, next) {

    if (!req.topic) {

        return next();
    }

    if (req.topic.isClosed) {
        return res.status(403).json({ message: 'Topic is closed' });
    }

    next();
}

module.exports = checkTopicOpen;
