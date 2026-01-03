const User = require('../schemas/User');

async function isApproved(req, res, next) {
    try {
        if (!req.user || !req.user.id) {
            return res.status(401).json({ message: 'Unauthorized' });
        }
        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(401).json({ message: 'Unauthorized' });
        }
        if (user.isBanned) {
            return res.status(403).json({ message: 'User is banned' });
        }
        if (user.registrationStatus !== 'approved' || !user.isActive) {
            return res.status(403).json({ message: 'User is not approved' });
        }
        next();
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({error:'Server error'});
    }
}
module.exports = isApproved;
