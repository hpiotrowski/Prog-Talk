const User = require('../schemas/User');

async function isAdminUser(userId) {
    const user = await User.findById(userId).select('role');
    return !!(user && user.role === 'admin');
}

module.exports = { isAdminUser };
