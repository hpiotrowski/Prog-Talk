const express = require('express');
const mongoose = require('mongoose');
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
const checkTopicAccess = require('../middleware/checkTopicAccess');
const checkTopicOpen = require('../middleware/checkTopicOpen');
const checkTopicBlock = require('../middleware/checkTopicBlock');
const { isAdminUser } = require('../utils/adminHelper');




router.get("/all", requireAuth, isApproved, async (req, res) => {
    try {
        const admin = await isAdminUser(req.user.id);
        const filter = {};
        if (!admin) filter.isHidden = false; // nie wysylamy ukrytych tematow

        if (!req.query.latest && req.query.q) {//jesli wpisal q
            const regex = new RegExp(req.query.q, 'i');
            filter.$or = [{ name: { $regex: regex } }, { description: { $regex: regex } }];
        } else {
            filter.parentId = req.query.parentId || null; // jesli wpisal parentId
        }

        const page = parseInt(req.query.page) || 0;
        const limit = parseInt(req.query.limit) || 12;
        const queryFn = Topic.find(filter).lean(); // przygotowanie zapytania do bazy

        if (req.query.latest) {
            queryFn.sort({ createdAt: -1 }).limit(5); //do main page 5 najnowyszch
        } else {
            queryFn.sort({ createdAt: -1 });
            if (page > 0) queryFn.skip((page - 1) * limit).limit(limit); // paginacja
        }

        const topics = await queryFn;
        const userId = req.user.id;

        const items = topics.map((topic) => ({
            ...topic,
            likesCount: (topic.likedBy || []).length,
            likedByMe: (topic.likedBy || []).some(id => id.toString() === userId),
            likedBy: undefined // nie wysylamy id
        }));

        if (page > 0 && !req.query.latest) {
            const total = await Topic.countDocuments(filter);
            return res.json({ items, total, page, pages: Math.ceil(total / limit) });
        }
        return res.json(items);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Server error" })
    }
})

//dane do wyswietlenia tematu
router.get('/:id', requireAuth, isApproved, checkTopicAccess, async (req, res) => {
    try {
        const topic = req.topic;
        await topic.populate('parentId', 'name');
        await topic.populate('creator', 'username');

        //sprawdz blok
        let userBlocked = false;
        const ancestors = topic.ancestors || [];
        const block = await TopicBlock.findOne({
            topicId: { $in: [topic._id, ...ancestors] },
            userId: req.user.id,
            isActive: true
        });

        if (block) {
            const pathIds = [topic._id, ...ancestors].map(id => id.toString());
            const isAllowed = (block.allowedTopicIds || []).some(id => pathIds.includes(id.toString()));
            if (!isAllowed) userBlocked = true;
        }

        // sprawdz moda
        const admin = await isAdminUser(req.user.id);
        let canModerate = false;
        if (admin) {
            canModerate = true;
        } else {
            canModerate = await Topic.exists({
                _id: { $in: [topic._id, ...ancestors] },
                moderators: req.user.id,
            });
        }

        if (userBlocked) {
            canModerate = false;
        }

        const topicObj = topic.toObject();
        res.json({
            ...topicObj,
            likesCount: (topic.likedBy || []).length,
            likedByMe: (topic.likedBy || []).some(id => id.toString() === req.user.id),
            isBlocked: userBlocked,
            canModerate: !!canModerate,  //zamiana na true/false
            likedBy: undefined
        });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

//stworz subtopic
router.post('/:parentId/create', requireAuth, isApproved, checkTopicAccess, checkTopicOpen, checkTopicBlock, async (req, res) => {
    try {
        const parentTopic = req.topic;
        const { name, description } = req.body;
        if (!name || !description) return res.status(400).json({ error: 'Name and description required' });

        const admin = await isAdminUser(req.user.id);

        if (!admin) {

            const canModerate = await Topic.exists({
                _id: { $in: [parentTopic._id, ...parentTopic.ancestors] },
                moderators: req.user.id,
            });
            if (!canModerate) return res.status(403).json({ error: 'Only moderators can create subtopics' });
        }

        const nameExists = await Topic.findOne({ parentId: parentTopic._id, name });
        if (nameExists) return res.status(409).json({ message: 'Topic name exists' });


        const topic = new Topic({
            creator: req.user.id,
            name, description,
            parentId: parentTopic._id,
            ancestors: [...parentTopic.ancestors, parentTopic._id],
            moderators: [req.user.id],
            mainModerator: req.user.id,
        });

        await topic.save();

        const io = req.app.get('io');
        if (io) io.to(req.params.parentId).emit('topicCreated', topic);

        res.status(201).json(topic);
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Failed to create topic' });
    }
});

//swtorz root
router.post('/create', requireAuth, isApproved, async (req, res) => {

    try {
        const { name, description } = req.body;
        if (await Topic.findOne({ parentId: null, name })) {
            return res.status(409).json({ message: 'Root topic name exists' });
        }

        const topic = new Topic({
            creator: req.user.id,
            name, description,
            parentId: null,
            moderators: [req.user.id],
            mainModerator: req.user.id
        });

        await topic.save();

        const io = req.app.get('io');
        if (io) io.emit('rootTopicCreated', topic);

        res.status(201).json(topic);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to create topic' });
    }
});

// Like 
router.post('/:id/like', requireAuth, isApproved, checkTopicAccess, checkTopicOpen, checkTopicBlock, async (req, res) => {
    try {
        const topic = req.topic;
        const userId = req.user.id;

        const index = topic.likedBy.indexOf(userId); //czy juz jest w liscie
        if (index === -1) {
            topic.likedBy.push(userId);
        } else {
            topic.likedBy.splice(index, 1);
        }
        await topic.save();

        const io = req.app.get('io');
        if (io) io.emit('topicLiked', { topicId: topic._id, likesCount: topic.likedBy.length });

        res.json({ liked: index === -1, likesCount: topic.likedBy.length });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to like topic' });
    }
});



router.patch('/:id', isMod, isApproved, checkTopicAccess, async (req, res) => {
    try {
        const topic = req.topic;

        const { name, description } = req.body;
        if (name !== undefined) {
            const nameExists = await Topic.findOne({
                parentId: topic.parentId,
                name: name,
                _id: { $ne: topic._id }
            });
            if (nameExists) return res.status(409).json({ message: 'Topic with this name already exists in this section' });
            topic.name = name;
        }
        if (description !== undefined) topic.description = description;

        await topic.save();
        res.json(topic);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to update topic' });
    }
});

// moderatorzy
router.get('/:id/moderators', requireAuth, isApproved, checkTopicAccess, async (req, res) => {
    try {
        const topic = req.topic;
        const page = Math.max(parseInt(req.query.page) || 1, 1);
        const limit = Math.max(parseInt(req.query.limit) || 10, 1);

        await topic.populate('moderators', 'username email');
        await topic.populate('mainModerator', 'username email');

        // lokalni
        const localModIds = new Set((topic.moderators || []).map(m => m._id.toString()));
        //dto
        const result = (topic.moderators || []).map(mod => ({
            _id: mod._id,
            username: mod.username,
            email: mod.email,
            isMainModerator: topic.mainModerator && topic.mainModerator._id.toString() === mod._id.toString(),
            isInherited: false,
        }));

        // dziedziczenie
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

        //paginacja
        const total = result.length;
        const start = (page - 1) * limit;
        const paginatedResult = result.slice(start, start + limit);

        res.json({ moderators: paginatedResult, total, page, limit });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Promote 
router.post('/:id/promote', isMod, isApproved, checkTopicAccess, checkTopicBlock, async (req, res) => {
    try {
        const topic = req.topic;
        const { userId, email } = req.body;
        if (!userId && !email) return res.status(400).json({ message: 'email or userId is required' });
        let user = null;
        if (userId) user = await User.findById(userId).select('_id');
        else if (email) user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('_id');

        if (!user) return res.status(404).json({ message: 'User not found' });

        //sprawdz czy juz jest modem (bezposrednio lub przez dziedziczenie)
        const alreadyMod = await Topic.exists({
            _id: { $in: [topic._id, ...(topic.ancestors || [])] },
            moderators: user._id,
        });
        if (alreadyMod) {
            return res.status(409).json({ message: 'User is already a moderator of this topic' });
        }

        //dodaj do mods jak jeszcze nie ma
        if (!topic.moderators.find((id) => id.toString() === user._id.toString())) {
            topic.moderators.push(user._id);
            await topic.save();
        }

        //dodaj do topicmoderator
        const exists = await TopicModerator.findOne({ topicId: topic._id, userId: user._id });
        if (!exists) {
            await TopicModerator.create({
                topicId: topic._id,
                userId: user._id,
                promotedBy: req.user.id,
                isMain: false,
            });
        }


        res.status(200).json({ message: 'User promoted' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to promote user' });
    }
});

// Demote 
router.post('/:id/demote', isMod, isApproved, checkTopicAccess, checkTopicBlock, async (req, res) => {
    try {
        const topic = req.topic;
        const { userId } = req.body;
        if (!userId) return res.status(400).json({ message: 'userId is required' });
        //nie mozna mainModa zdemotowac
        if (topic.mainModerator && topic.mainModerator.toString() === userId) {
            return res.status(403).json({ message: 'Cannot demote main moderator' });
        }
        //sprawdz czy mainMod na sciezce(demotujacy)
        const pathTopicIds = [topic._id, ...(topic.ancestors || [])];
        const pathTopics = await Topic.find({ _id: { $in: pathTopicIds } }).select('mainModerator').lean();
        const isMainModOnPath = pathTopics.some(t => t.mainModerator?.toString() === req.user.id);

        //jesli nie jest mainModem na sciezce to czy go promotowal
        if (!isMainModOnPath) {
            const record = await TopicModerator.findOne({ topicId: req.params.id, userId });
            if (!record || !record.promotedBy || record.promotedBy.toString() !== req.user.id) {
                return res.status(403).json({ message: 'Only main moderators on the topic path can demote' });
            }
        }

        await TopicModerator.deleteOne({ topicId: req.params.id, userId });
        await Topic.updateOne({ _id: req.params.id }, { $pull: { moderators: userId } });



        res.status(200).json({ message: 'User demoted' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to demote moderator' });
    }
});

// Block 
router.post('/:id/block', isMod, isApproved, checkTopicAccess, checkTopicBlock, async (req, res) => {
    //admin moze blokowac kazdego
    //main mod moze blokowac modow i zwyklych uzytkownikow
    //mod moze blokowac tylko zwyklych uzytkownikow


    try {
        const topic = req.topic;
        const { userId, email, reason, allowedTopicIds } = req.body;
        if (!userId && !email) return res.status(400).json({ message: 'email or userId is required' });
        let user = null;
        if (userId) user = await User.findById(userId).select('_id');
        else if (email) user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('_id');
        if (!user) return res.status(404).json({ message: 'User not found' });
        const targetUserId = user._id;

        //sprawdz czy admin
        const requesterAdmin = await isAdminUser(req.user.id);
        const targetAdmin = await isAdminUser(targetUserId);

        if (targetAdmin) return res.status(403).json({ message: 'Cannot block an administrator' });
        //czy jestem mainMod na sciezce (od roota do tego tematu)
        const pathTopicIds = [topic._id, ...(topic.ancestors || [])];
        const pathTopics = await Topic.find({ _id: { $in: pathTopicIds } }).select('mainModerator').lean();
        const isMainMod = pathTopics.some(t => t.mainModerator?.toString() === req.user.id);
        //czy on jest modem
        const isTargetMod = (topic.moderators || []).some(id => id.toString() === targetUserId.toString());
        //czy on jest mainModem
        const isTargetMain = topic.mainModerator && topic.mainModerator.toString() === targetUserId.toString();


        if (isTargetMain && !requesterAdmin) return res.status(403).json({ message: 'Cannot block the main moderator' });
        if (isTargetMod && !requesterAdmin && !isMainMod) return res.status(403).json({ message: 'Only main mod/admin can block moderators' });

        //sprawdz czy juz zablokowany
        const existing = await TopicBlock.findOne({ topicId: req.params.id, userId: targetUserId, isActive: true });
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

        //usun z moderatorow
        if (isTargetMod) {
            await Topic.updateOne({ _id: req.params.id }, { $pull: { moderators: targetUserId } });
            await TopicModerator.deleteOne({ topicId: req.params.id, userId: targetUserId });
        }

        //jesli byl mainmodem to podmieniamy na siebie
        if (isTargetMain) {
            await Topic.updateOne(
                { _id: req.params.id },
                {
                    $set: { mainModerator: req.user.id },
                    $addToSet: { moderators: req.user.id }
                }
            );

            const modRecordExists = await TopicModerator.exists({ topicId: req.params.id, userId: req.user.id });
            if (!modRecordExists) {
                await TopicModerator.create({
                    topicId: req.params.id,
                    userId: req.user.id,
                    promotedBy: req.user.id
                });
            }
        }


        await Topic.updateMany(

            { ancestors: new mongoose.Types.ObjectId(req.params.id), moderators: targetUserId },//zamieniamy storng na obiekt mongo
            { $pull: { moderators: targetUserId } }
        );


        await Topic.updateMany(
            { ancestors: new mongoose.Types.ObjectId(req.params.id), mainModerator: targetUserId },
            {
                $set: { mainModerator: req.user.id },
                $addToSet: { moderators: req.user.id }
            }
        );

        res.json({ message: 'User blocked in topic' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to block user' });
    }
});

// Unblock
router.post('/:id/unblock', isMod, isApproved, checkTopicAccess, async (req, res) => {
    try {
        const { userId, email } = req.body;
        if (!userId && !email) return res.status(400).json({ message: 'email or userId is required' });

        let user = null;
        if (userId) user = await User.findById(userId).select('_id');
        else if (email) user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('_id');

        if (!user) return res.status(404).json({ message: 'User not found' });

        const block = await TopicBlock.findOne({ topicId: req.params.id, userId: user._id, isActive: true });
        if (!block) return res.status(404).json({ message: 'Block not found' });

        block.isActive = false;
        block.revokedAt = new Date();
        block.revokedBy = req.user.id;
        await block.save();

        res.json({ message: 'User unblocked in topic' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to unblock user' });
    }
});

// pobierz bloki
router.get('/:id/blocks', isMod, isApproved, checkTopicAccess, async (req, res) => {
    try {
        const topic = req.topic;
        const page = Math.max(parseInt(req.query.page) || 1, 1);
        const limit = Math.max(parseInt(req.query.limit) || 10, 1);
        const skip = (page - 1) * limit;

        const filter = {
            topicId: { $in: [topic._id, ...(topic.ancestors || [])] },
            isActive: true
        };

        const [blocks, total] = await Promise.all([
            TopicBlock.find(filter)
                .populate('userId', 'username email')
                .populate('topicId', 'name')
                .skip(skip)
                .limit(limit)
                .lean(),
            TopicBlock.countDocuments(filter)
        ]);


        const formatted = blocks.map((block) => {
            const blockTopicId = block.topicId._id ? block.topicId._id.toString() : block.topicId.toString();
            const currentTopicId = topic._id.toString();
            const isInherited = blockTopicId !== currentTopicId;

            return {
                _id: block._id,
                userId: block.userId?._id || block.userId,
                username: block.userId?.username || '',
                email: block.userId?.email || '',
                reason: block.reason,
                allowedTopicIds: block.allowedTopicIds,
                createdAt: block.createdAt,
                isInherited,
                inheritedFrom: isInherited ? (block.topicId.name || 'Parent Topic') : null
            };
        });

        res.json({ blocks: formatted, total, page, limit });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});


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
        console.error(error);
        res.status(500).json({ error: 'Failed to close topic' });
    }
});

// Open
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
        console.error(error);
        res.status(500).json({ error: 'Failed to open topic' });
    }
});

// Hide 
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
        console.error(error);
        res.status(500).json({ error: 'Failed to hide topic' });
    }
});

// Unhide 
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
        console.error(error);
        res.status(500).json({ error: 'Failed to unhide topic' });
    }
});

// last page
router.get('/:id/state', requireAuth, isApproved, checkTopicAccess, async (req, res) => {

    try {
        const state = await UserTopicState.findOne({ userId: req.user.id, topicId: req.params.id });
        if (!state) return res.json({ lastPage: 1 });
        res.json({ lastPage: state.lastPage });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});
//nie uzywamy
router.post('/:id/state', requireAuth, isApproved, checkTopicAccess, async (req, res) => {
    try {
        const { lastPage } = req.body;
        if (!lastPage) return res.status(400).json({ message: 'lastPage required' });

        await UserTopicState.updateOne(
            { userId: req.user.id, topicId: req.params.id },
            { lastPage: lastPage, updatedAt: new Date() },
            { upsert: true }
        );
        res.json({ message: 'State saved' });
    } catch (error) {
        console.error(error);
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



module.exports = router;
