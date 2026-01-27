const express = require('express');
const router = express.Router();
const Topic = require('../schemas/Topic');
const TopicModerator = require('../schemas/TopicModerator');
const TopicBlock = require('../schemas/TopicBlock');
const UserTopicState = require('../schemas/UserTopicState');
const User = require('../schemas/User');
const requireAuth = require('../middleware/requireAuth');
const isAdmin = require('../middleware/isAdmin');
const isMod = require('../middleware/isMod');
const isApproved = require('../middleware/isApproved');

async function isAdminUser(userId) {
    const user = await User.findById(userId).select('role');
    return !!(user && user.role === 'admin');
}

async function ensureTopicVisible(topic, userId, res) {
    if (!topic || !topic.isHidden) return true;
    const admin = await isAdminUser(userId);
    if (!admin) {
        res.status(403).json({ message: 'Topic is hidden' });
        return false;
    }
    return true;
}

function ensureTopicOpen(topic, res) {
    if (!topic || !topic.isClosed) return true;
    res.status(403).json({ message: 'Topic is closed' });
    return false;
}


router.get("/all", requireAuth, isApproved, async (req, res) => {
    try {
        const admin = await isAdminUser(req.user.id);
        const filter = {};
        if (!admin) {
            filter.isHidden = false;
        }

        if (req.query.latest) {

        } else if (req.query.q) {
            const regex = new RegExp(req.query.q, 'i');
            filter.$or = [
                { name: { $regex: regex } },
                { description: { $regex: regex } }
            ];
        } else {
            if (req.query.parentId) {
                filter.parentId = req.query.parentId;
            } else {
                filter.parentId = null;
            }
        }

        const page = parseInt(req.query.page) || 0;
        const limit = parseInt(req.query.limit) || 10;

        const queryFn = Topic.find(filter).lean();

        if (req.query.latest) {
            queryFn.sort({ createdAt: -1 }).limit(5);
        } else {
            queryFn.sort({ createdAt: -1 });
            if (page > 0) {
                queryFn.skip((page - 1) * limit).limit(limit);
            }
        }

        const topics = await queryFn;
        const userId = req.user.id;
        const items = topics.map((topic) => {
            const likedBy = Array.isArray(topic.likedBy) ? topic.likedBy : [];
            const { likedBy: _ignored, ...rest } = topic;
            return {
                ...rest,
                likesCount: likedBy.length,
                likedByMe: likedBy.some((id) => id.toString() === userId),
            };
        });

        if (page > 0 && !req.query.latest) {
            const total = await Topic.countDocuments(filter);
            return res.json({
                items,
                total,
                page,
                pages: Math.ceil(total / limit)
            });
        }
        return res.json(items);



    } catch (error) {
        console.log
        res.status(500).json({ error: "Server error" })
    }

})


// Get topic
router.get('/:id', requireAuth, isApproved, async (req, res) => {
    try {
        const topic = await Topic.findById(req.params.id)
            .populate('parentId', 'name')
            .populate('creator', 'username')
            .lean();
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found' });
        }
        if (!(await ensureTopicVisible(topic, req.user.id, res))) return;
        const likedBy = Array.isArray(topic.likedBy) ? topic.likedBy : [];
        const { likedBy: _ignored, ...rest } = topic;

        const blocks = await TopicBlock.find({
            topicId: { $in: [topic._id, ...topic.ancestors] },
            userId: req.user.id,
            isActive: true
        });

        let isBlocked = false;
        const topicPathIds = [topic._id, ...topic.ancestors].map(id => id.toString());

        for (const block of blocks) {
            const allowed = (block.allowedTopicIds || []).some(id => topicPathIds.includes(id.toString()));
            if (!allowed) {
                isBlocked = true;
                break;
            }
        }

        res.json({
            ...rest,
            likesCount: likedBy.length,
            likedByMe: likedBy.some((id) => id.toString() === req.user.id),
            isBlocked: !!isBlocked
        });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});
// Create topic
router.post('/:parentId/create', requireAuth, isApproved, async (req, res) => {
    try {
        if (!req.body.name || !req.body.description) {
            return res.status(400).json({ error: 'name and description are required' });
        }
        const parentTopic = await Topic.findById(req.params.parentId);

        if (!parentTopic) {
            return res.status(404).json({ error: 'Parent topic not found' });
        }
        if (!(await ensureTopicVisible(parentTopic, req.user.id, res))) return;
        if (!ensureTopicOpen(parentTopic, res)) return;

        const admin = await isAdminUser(req.user.id);
        if (!admin) {
            const isBlocked = await TopicBlock.exists({
                topicId: { $in: [parentTopic._id, ...parentTopic.ancestors] },
                userId: req.user.id,
                isActive: true
            });
            if (isBlocked) {
                return res.status(403).json({ error: 'You are blocked in this section' });
            }

            const canModerate = await Topic.exists({
                _id: { $in: [parentTopic._id, ...parentTopic.ancestors] },
                moderators: req.user.id,
            });
            if (!canModerate) {
                return res.status(403).json({ error: 'You are not a moderator of the parent topic' });
            }
        }

        const ancestors = [...parentTopic.ancestors, parentTopic._id];
        const moderators = [...parentTopic.moderators];
        if (!moderators.find((id) => id.toString() === req.user.id)) {
            moderators.push(req.user.id);
        }

        const nameExists = await Topic.findOne({ parentId: parentTopic._id, name: req.body.name });
        if (nameExists) {
            return res.status(409).json({ message: 'Topic with this name already exists in this section' });
        }

        const topic = new Topic({
            creator: req.user.id,
            name: req.body.name,
            description: req.body.description,
            parentId: parentTopic._id,
            ancestors: ancestors,
            moderators: moderators,
            mainModerator: req.user.id,
            isClosed: false,
            isHidden: false
        });

        await topic.save();


        const io = req.app.get('io');
        if (io) {
            io.to(parentId).emit('topicCreated', {
                _id: topic._id,
                name: topic.name,
                parentId: topic.parentId,
            });
        }

        res.status(201).json(topic);

    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Failed to create topic' });
    }
});

// Create root topic
router.post('/create', requireAuth, isApproved, async (req, res) => {
    try {
        const nameExists = await Topic.findOne({ parentId: null, name: req.body.name });
        if (nameExists) {
            return res.status(409).json({ message: 'Topic with this name already exists' });
        }

        const topic = new Topic({
            creator: req.user.id,
            name: req.body.name,
            description: req.body.description,
            parentId: null,
            moderators: [req.user.id],
            mainModerator: req.user.id,
            isClosed: false,
            isHidden: false
        });

        await topic.save();


        const io = req.app.get('io');
        if (io) {
            io.emit('rootTopicCreated', {
                _id: topic._id,
                name: topic.name,
            });
        }

        res.status(201).json(topic);

    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Failed to create topic' });
    }
});
// Like topic
router.post('/:id/like', requireAuth, isApproved, async (req, res) => {
    try {
        const topic = await Topic.findById(req.params.id);
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found' });
        }
        if (!(await ensureTopicVisible(topic, req.user.id, res))) return;
        if (!ensureTopicOpen(topic, res)) return;
        const alreadyLiked = topic.likedBy.some((id) => id.toString() === req.user.id);
        if (alreadyLiked) {
            topic.likedBy = topic.likedBy.filter((id) => id.toString() !== req.user.id);
        } else {
            topic.likedBy.push(req.user.id);
        }
        await topic.save();
        res.status(200).json({ liked: !alreadyLiked, likesCount: topic.likedBy.length });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Failed to like topic' });
    }
});


// Edit topic metadata
router.patch('/:id', isMod, isApproved, async (req, res) => {
    try {
        const topic = await Topic.findById(req.params.id);
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found' });
        }
        if (!(await ensureTopicVisible(topic, req.user.id, res))) return;
        const { name, description } = req.body;
        if (name !== undefined) {
            const nameExists = await Topic.findOne({
                parentId: topic.parentId,
                name: name,
                _id: { $ne: topic._id }
            });
            if (nameExists) {
                return res.status(409).json({ message: 'Topic with this name already exists in this section' });
            }
            topic.name = name;
        }
        if (description !== undefined) topic.description = description;
        await topic.save();
        res.json(topic);
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Failed to update topic' });
    }
});

// List moderators 
router.get('/:id/moderators', requireAuth, isApproved, async (req, res) => {
    try {
        const topic = await Topic.findById(req.params.id)
            .populate('moderators', 'username email')
            .populate('mainModerator', 'username email');
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found' });
        }
        if (!(await ensureTopicVisible(topic, req.user.id, res))) return;

        // Get local moderators
        const localModIds = new Set(topic.moderators.map(m => m._id.toString()));
        const result = topic.moderators.map(mod => ({
            _id: mod._id,
            username: mod.username,
            email: mod.email,
            isMainModerator: topic.mainModerator && topic.mainModerator._id.toString() === mod._id.toString(),
            isInherited: false,
        }));

        // Get inherited moderators 
        if (topic.ancestors && topic.ancestors.length > 0) {
            const ancestorTopics = await Topic.find({ _id: { $in: topic.ancestors } })
                .populate('moderators', 'username email')
                .lean();

            for (const ancestor of ancestorTopics) {
                for (const mod of ancestor.moderators || []) {
                    if (!localModIds.has(mod._id.toString())) {
                        localModIds.add(mod._id.toString());
                        result.push({
                            _id: mod._id,
                            username: mod.username,
                            email: mod.email,
                            isMainModerator: false,
                            isInherited: true,
                            inheritedFrom: ancestor.name,
                        });
                    }
                }
            }
        }

        res.json({ moderators: result });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Promote user to moderator
router.post('/:id/promote', isMod, isApproved, async (req, res) => {
    try {
        const { userId, email } = req.body;
        if (!userId && !email) {
            return res.status(400).json({ message: 'email or userId is required' });
        }

        let user = null;
        if (userId) {
            user = await User.findById(userId).select('_id');
        } else if (email) {
            const normalizedEmail = String(email).toLowerCase().trim();
            user = await User.findOne({ email: normalizedEmail }).select('_id');
        }
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const topic = await Topic.findById(req.params.id);
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found' });
        }
        if (!(await ensureTopicVisible(topic, req.user.id, res))) return;

        if (!topic.moderators.find((id) => id.toString() === user._id.toString())) {
            topic.moderators.push(user._id);
            await topic.save();
        }

        const exists = await TopicModerator.findOne({ topicId: topic._id, userId: user._id });
        if (!exists) {
            await TopicModerator.create({
                topicId: topic._id,
                userId: user._id,
                promotedBy: req.user.id,
                isMain: false,
            });
        }

        const descendantTopics = await Topic.find({ ancestors: topic._id })
            .select('_id moderators mainModerator')
            .lean();
        const targetId = user._id.toString();
        const descendantIds = descendantTopics
            .filter((child) => {
                const isMain = child.mainModerator && child.mainModerator.toString() === targetId;
                const isMod = (child.moderators || []).some((id) => id.toString() === targetId);
                return !isMain && !isMod;
            })
            .map((child) => child._id);

        if (descendantIds.length > 0) {
            await Topic.updateMany(
                { _id: { $in: descendantIds } },
                { $addToSet: { moderators: user._id } }
            );

            const records = descendantIds.map((topicId) => ({
                topicId,
                userId: user._id,
                promotedBy: req.user.id,
                isMain: false,
            }));
            try {
                await TopicModerator.insertMany(records, { ordered: false });
            } catch (error) {
                if (!error || error.code !== 11000) {
                    throw error;
                }
            }
        }

        res.status(200).json({ message: 'User promoted' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Failed to promote user' });
    }
});

// Demote moderator

router.post('/:id/demote', isMod, isApproved, async (req, res) => {
    try {
        const { userId } = req.body;
        if (!userId) {
            return res.status(400).json({ message: 'userId is required' });
        }
        const topic = await Topic.findById(req.params.id).select('mainModerator ancestors');
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found' });
        }
        if (!(await ensureTopicVisible(topic, req.user.id, res))) return;
        if (topic.mainModerator && topic.mainModerator.toString() === userId) {
            return res.status(403).json({ message: 'Cannot demote main moderator' });
        }

        // Check if requester is mainModerator of this 
        const pathTopicIds = [topic._id, ...(topic.ancestors || [])];
        const pathTopics = await Topic.find({ _id: { $in: pathTopicIds } }).select('mainModerator').lean();
        const isMainModOnPath = pathTopics.some(t => t.mainModerator?.toString() === req.user.id);

        if (!isMainModOnPath) {

            const record = await TopicModerator.findOne({ topicId: req.params.id, userId });
            if (!record || !record.promotedBy || record.promotedBy.toString() !== req.user.id) {
                return res.status(403).json({ message: 'Only main moderators on the topic path can demote' });
            }
        }

        const descendantTopics = await Topic.find({
            ancestors: req.params.id,
            mainModerator: { $ne: userId },
        })
            .select('_id')
            .lean();
        const topicIds = [req.params.id, ...descendantTopics.map((child) => child._id)];

        await TopicModerator.deleteMany({ topicId: { $in: topicIds }, userId });
        await Topic.updateMany(
            { _id: { $in: topicIds }, mainModerator: { $ne: userId } },
            { $pull: { moderators: userId } }
        );
        res.status(200).json({ message: 'User demoted' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Failed to demote moderator' });
    }
});

// Block user in topic
router.post('/:id/block', isMod, isApproved, async (req, res) => {
    try {
        const { userId, email, reason, allowedTopicIds } = req.body;
        if (!userId && !email) {
            return res.status(400).json({ message: 'email or userId is required' });
        }
        const topic = await Topic.findById(req.params.id).select('isHidden moderators mainModerator ancestors');
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found' });
        }
        if (!(await ensureTopicVisible(topic, req.user.id, res))) return;

        let user = null;
        if (userId) {
            user = await User.findById(userId).select('_id');
        } else {
            const normalizedEmail = String(email).toLowerCase().trim();
            user = await User.findOne({ email: normalizedEmail }).select('_id');
        }
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        const targetUserId = user._id;

        // Hierarchy Checks
        const requesterAdmin = await isAdminUser(req.user.id);
        const targetAdmin = await isAdminUser(targetUserId);

        if (targetAdmin) {
            return res.status(403).json({ message: 'Cannot block an administrator' });
        }

        const isMainMod = topic.mainModerator && topic.mainModerator.toString() === req.user.id;
        const isTargetMod = topic.moderators.some(id => id.toString() === targetUserId.toString());
        const isTargetMain = topic.mainModerator && topic.mainModerator.toString() === targetUserId.toString();

        if (isTargetMain && !requesterAdmin) {
            return res.status(403).json({ message: 'Cannot block the main moderator' });
        }

        if (isTargetMod && !requesterAdmin && !isMainMod) {
            return res.status(403).json({ message: 'Only the main moderator or admin can block other moderators' });
        }

        if (isTargetMod) {
            const descendantTopics = await Topic.find({
                ancestors: req.params.id,
                mainModerator: { $ne: targetUserId },
            }).select('_id').lean();
            const topicIds = [req.params.id, ...descendantTopics.map((child) => child._id)];

            await TopicModerator.deleteMany({ topicId: { $in: topicIds }, userId: targetUserId });
            await Topic.updateMany(
                { _id: { $in: topicIds }, mainModerator: { $ne: targetUserId } },
                { $pull: { moderators: targetUserId } }
            );
        }

        const existing = await TopicBlock.findOne({
            topicId: req.params.id,
            userId: targetUserId,
            isActive: true,
        });

        if (existing) {
            existing.reason = reason || existing.reason;
            existing.allowedTopicIds = Array.isArray(allowedTopicIds) ? allowedTopicIds : existing.allowedTopicIds;
            await existing.save();
            return res.json({ message: 'User already blocked, updated block' });
        }

        await TopicBlock.create({
            topicId: req.params.id,
            userId: targetUserId,
            blockedBy: req.user.id,
            reason: reason || '',
            allowedTopicIds: Array.isArray(allowedTopicIds) ? allowedTopicIds : [],
            isActive: true,
        });


        await Topic.updateMany(
            { $or: [{ ancestors: req.params.id }, { _id: req.params.id }] },
            { $pull: { moderators: targetUserId } }
        );


        await Topic.updateMany(
            {
                $or: [
                    { ancestors: req.params.id },
                    { _id: req.params.id }
                ],
                mainModerator: targetUserId
            },
            {
                $set: { mainModerator: req.user.id },
                $addToSet: { moderators: req.user.id }
            }
        );

        res.json({ message: 'User blocked in topic' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Failed to block user' });
    }
});

// Unblock user in topic
router.post('/:id/unblock', isMod, isApproved, async (req, res) => {
    try {
        const { userId, email } = req.body;
        if (!userId && !email) {
            return res.status(400).json({ message: 'email or userId is required' });
        }
        const topic = await Topic.findById(req.params.id).select('isHidden');
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found' });
        }
        if (!(await ensureTopicVisible(topic, req.user.id, res))) return;

        let user = null;
        if (userId) {
            user = await User.findById(userId).select('_id');
        } else {
            const normalizedEmail = String(email).toLowerCase().trim();
            user = await User.findOne({ email: normalizedEmail }).select('_id');
        }
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        const targetUserId = user._id;

        const block = await TopicBlock.findOne({
            topicId: req.params.id,
            userId: targetUserId,
            isActive: true,
        });
        if (!block) {
            return res.status(404).json({ message: 'Block not found' });
        }
        block.isActive = false;
        block.revokedAt = new Date();
        block.revokedBy = req.user.id;
        await block.save();
        res.json({ message: 'User unblocked in topic' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Failed to unblock user' });
    }
});

// List blocks in topic
router.get('/:id/blocks', isMod, isApproved, async (req, res) => {
    try {
        const topic = await Topic.findById(req.params.id).select('isHidden');
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found' });
        }
        if (!(await ensureTopicVisible(topic, req.user.id, res))) return;
        const blocks = await TopicBlock.find({ topicId: req.params.id, isActive: true })
            .populate('userId', 'username email');
        const formatted = blocks.map((block) => ({
            _id: block._id,
            userId: block.userId && block.userId._id ? block.userId._id : block.userId,
            username: block.userId && block.userId.username ? block.userId.username : '',
            email: block.userId && block.userId.email ? block.userId.email : '',
            reason: block.reason,
            allowedTopicIds: block.allowedTopicIds,
            createdAt: block.createdAt,
        }));
        res.json({ blocks: formatted });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Close topic (admin)
router.post('/:id/close', isAdmin, isApproved, async (req, res) => {
    try {
        const topic = await Topic.findById(req.params.id);
        if (!topic) return res.status(404).json({ message: 'Topic not found' });
        topic.isClosed = true;
        topic.closedAt = new Date();
        topic.closedBy = req.user.id;
        await topic.save();
        res.json({ message: 'Topic closed' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Failed to close topic' });
    }
});

// Open topic (admin)
router.post('/:id/open', isAdmin, isApproved, async (req, res) => {
    try {
        const topic = await Topic.findById(req.params.id);
        if (!topic) return res.status(404).json({ message: 'Topic not found' });
        topic.isClosed = false;
        topic.closedAt = null;
        topic.closedBy = null;
        await topic.save();
        res.json({ message: 'Topic opened' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Failed to open topic' });
    }
});

// Hide topic (admin)
router.post('/:id/hide', isAdmin, isApproved, async (req, res) => {
    try {
        const topic = await Topic.findById(req.params.id);
        if (!topic) return res.status(404).json({ message: 'Topic not found' });
        topic.isHidden = true;
        topic.hiddenAt = new Date();
        topic.hiddenBy = req.user.id;
        await topic.save();
        res.json({ message: 'Topic hidden' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Failed to hide topic' });
    }
});

// Unhide topic (admin)
router.post('/:id/unhide', isAdmin, isApproved, async (req, res) => {
    try {
        const topic = await Topic.findById(req.params.id);
        if (!topic) return res.status(404).json({ message: 'Topic not found' });
        topic.isHidden = false;
        topic.hiddenAt = null;
        topic.hiddenBy = null;
        await topic.save();
        res.json({ message: 'Topic unhidden' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Failed to unhide topic' });
    }
});

// User last page in topic
router.get('/:id/state', requireAuth, isApproved, async (req, res) => {
    try {
        const topic = await Topic.findById(req.params.id).select('isHidden');
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found' });
        }
        if (!(await ensureTopicVisible(topic, req.user.id, res))) return;
        const state = await UserTopicState.findOne({
            userId: req.user.id,
            topicId: req.params.id,
        });
        if (!state) {
            return res.json({ lastPage: 1 });
        }
        res.json({ lastPage: state.lastPage });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/:id/state', requireAuth, isApproved, async (req, res) => {
    try {
        const { lastPage } = req.body;
        if (!lastPage || Number.isNaN(Number(lastPage))) {
            return res.status(400).json({ message: 'lastPage is required' });
        }
        const topic = await Topic.findById(req.params.id).select('isHidden');
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found' });
        }
        if (!(await ensureTopicVisible(topic, req.user.id, res))) return;
        const state = await UserTopicState.findOneAndUpdate(
            { userId: req.user.id, topicId: req.params.id },
            { lastPage: Number(lastPage), lastViewedAt: new Date() },
            { upsert: true, new: true }
        );
        res.json({ lastPage: state.lastPage });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});


router.delete('/:id', isAdmin, async (req, res) => {
    try {
        const topic = await Topic.findById(req.params.id)
        if (!topic) { return res.status(404).json({ message: 'Topic not found' }) }
        await topic.deleteOne()
        res.json({ message: 'Topic deleted' })
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
})

router.get('/:id/can-moderate', requireAuth, isApproved, async (req, res) => {
    try {
        const admin = await isAdminUser(req.user.id);
        if (admin) return res.json({ canModerate: true });

        const topic = await Topic.findById(req.params.id).select('ancestors');
        if (!topic) return res.status(404).json({ message: 'Topic not found' });

        const canModerate = await Topic.exists({
            _id: { $in: [topic._id, ...topic.ancestors] },
            moderators: req.user.id,
        });

        res.json({ canModerate: !!canModerate });//zmiana na bool z obiektu mongo
    } catch (err) {
        console.error('Error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});


module.exports = router;
