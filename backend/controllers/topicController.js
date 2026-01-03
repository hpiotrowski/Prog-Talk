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


router.get("/all", requireAuth, isApproved, async(req,res)=>{
    try{
        const admin = await isAdminUser(req.user.id);
        const filter = admin ? {} : { isHidden: false };
        const topics = await Topic.find(filter);
        return res.send(topics)



    }catch(error){
        console.log
        res.status(500).json({error:"Server error"})
    }

})


//pobierz temat
router.get('/:id', requireAuth, isApproved, async (req, res) => {  
    try {
        const topic = await Topic.findById(req.params.id);  
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found' });
        }
        if (topic.isHidden) {
            const admin = await isAdminUser(req.user.id);
            if (!admin) {
                return res.status(403).json({ message: 'Topic is hidden' });
            }
        }
        res.json(topic);
    } catch (error) {
        console.error('Błąd:', error);
        res.status(500).json({ error: 'Server error' });
    }
});
//utwórz temat
router.post('/:parentId/create', requireAuth, isApproved, async (req, res) => {
    try {
        if(!req.body.name || !req.body.description){
            return res.status(400).json({ error: 'name i description są wymagane' });
        }
        const parentTopic = await Topic.findById(req.params.parentId);
        
        if (!parentTopic) {
            return res.status(404).json({ error: 'Temat nadrzędny nie istnieje' });
        }

        const canModerate = await Topic.exists({
            _id: { $in: [parentTopic._id, ...parentTopic.ancestors] },
            moderators: req.user.id,
        });
        if (!canModerate) {
            return res.status(403).json({ error: 'You are not a moderator of the parent topic' });
        }
        
        const ancestors = [...parentTopic.ancestors, parentTopic._id];
        const moderators = [...parentTopic.moderators];
        if (!moderators.find((id) => id.toString() === req.user.id)) {
            moderators.push(req.user.id);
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
        res.status(201).json(topic);
        
    } catch (error) {
        console.error('Błąd:', error);
        res.status(500).json({ error: 'Błąd tworzenia tematu' });
    }
});

//utwórz temat główny
router.post('/create', requireAuth, isApproved, async (req, res) => {
    try {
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
        res.status(201).json(topic);
        
    } catch (error) {
        console.error('Błąd:', error);
        res.status(500).json({ error: 'Błąd tworzenia tematu' });
    }
});
//polub temat
router.post('/:id/like', requireAuth, isApproved, async (req, res) => {
    try {
        const topic = await Topic.findById(req.params.id);
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found' });
        }
        const alreadyLiked = topic.likedBy.some((id) => id.toString() === req.user.id);
        if (alreadyLiked) {
            topic.likedBy = topic.likedBy.filter((id) => id.toString() !== req.user.id);
        } else {
            topic.likedBy.push(req.user.id);
        }
        await topic.save();
        res.status(200).json({ liked: !alreadyLiked });
    } catch (error) {
        console.error('Błąd:', error);
        res.status(500).json({ error: 'Błąd likeowania tematu' });
    }
});


//edytuj metadane tematu
router.patch('/:id', isMod, isApproved, async (req, res) => {
    try {
        const topic = await Topic.findById(req.params.id);
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found' });
        }
        const { name, description } = req.body;
        if (name !== undefined) topic.name = name;
        if (description !== undefined) topic.description = description;
        await topic.save();
        res.json(topic);
    } catch (error) {
        console.error('Błąd:', error);
        res.status(500).json({ error: 'Błąd edycji tematu' });
    }
});

//lista moderatorów
router.get('/:id/moderators', requireAuth, isApproved, async (req, res) => {
    try {
        const topic = await Topic.findById(req.params.id).populate('moderators', 'username email');
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found' });
        }
        res.json({ moderators: topic.moderators });
    } catch (error) {
        console.error('Błąd:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

//promuj użytkownika jako moderator
router.post('/:id/promote', isMod, isApproved, async (req, res) => {
    try {
        const { userId } = req.body;
        if (!userId) {
            return res.status(400).json({ message: 'userId is required' });
        }
        const user = await User.findById(userId).select('_id');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const topic = await Topic.findById(req.params.id);
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found' });
        }

        if (!topic.moderators.find((id) => id.toString() === userId)) {
            topic.moderators.push(userId);
            await topic.save();
        }

        const exists = await TopicModerator.findOne({ topicId: topic._id, userId });
        if (!exists) {
            await TopicModerator.create({
                topicId: topic._id,
                userId,
                promotedBy: req.user.id,
                isMain: false,
            });
        }

        res.status(200).json({ message: 'User promoted' });
    } catch (error) {
        console.error('Błąd:', error);
        res.status(500).json({ error: 'Błąd promowania użytkownika' });
    }
});

//cofnij moderatora
router.post('/:id/demote', isMod, isApproved, async (req, res) => {
    try {
        const { userId } = req.body;
        if (!userId) {
            return res.status(400).json({ message: 'userId is required' });
        }
        const topic = await Topic.findById(req.params.id).select('mainModerator');
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found' });
        }
        if (topic.mainModerator && topic.mainModerator.toString() === userId) {
            return res.status(403).json({ message: 'Cannot demote main moderator' });
        }
        const record = await TopicModerator.findOne({ topicId: req.params.id, userId });
        if (record && record.promotedBy && record.promotedBy.toString() !== req.user.id) {
            return res.status(403).json({ message: 'You can only demote users you promoted' });
        }

        await TopicModerator.deleteOne({ topicId: req.params.id, userId });
        await Topic.updateOne({ _id: req.params.id }, { $pull: { moderators: userId } });
        res.status(200).json({ message: 'User demoted' });
    } catch (error) {
        console.error('Błąd:', error);
        res.status(500).json({ error: 'Błąd cofania moderatora' });
    }
});

//zablokuj użytkownika w temacie
router.post('/:id/block', isMod, isApproved, async (req, res) => {
    try {
        const { userId, reason, allowedTopicIds } = req.body;
        if (!userId) {
            return res.status(400).json({ message: 'userId is required' });
        }

        const existing = await TopicBlock.findOne({
            topicId: req.params.id,
            userId,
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
            userId,
            blockedBy: req.user.id,
            reason: reason || '',
            allowedTopicIds: Array.isArray(allowedTopicIds) ? allowedTopicIds : [],
            isActive: true,
        });

        res.json({ message: 'User blocked in topic' });
    } catch (error) {
        console.error('Błąd:', error);
        res.status(500).json({ error: 'Błąd blokowania użytkownika' });
    }
});

//odblokuj użytkownika w temacie
router.post('/:id/unblock', isMod, isApproved, async (req, res) => {
    try {
        const { userId } = req.body;
        if (!userId) {
            return res.status(400).json({ message: 'userId is required' });
        }
        const block = await TopicBlock.findOne({
            topicId: req.params.id,
            userId,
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
        console.error('Błąd:', error);
        res.status(500).json({ error: 'Błąd odblokowania użytkownika' });
    }
});

//lista blokad w temacie
router.get('/:id/blocks', isMod, isApproved, async (req, res) => {
    try {
        const blocks = await TopicBlock.find({ topicId: req.params.id, isActive: true });
        res.json({ blocks });
    } catch (error) {
        console.error('Błąd:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

//zamknij temat (admin)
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
        console.error('Błąd:', error);
        res.status(500).json({ error: 'Błąd zamknięcia tematu' });
    }
});

//otwórz temat (admin)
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
        console.error('Błąd:', error);
        res.status(500).json({ error: 'Błąd otwarcia tematu' });
    }
});

//ukryj temat (admin)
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
        console.error('Błąd:', error);
        res.status(500).json({ error: 'Błąd ukrycia tematu' });
    }
});

//odkryj temat (admin)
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
        console.error('Błąd:', error);
        res.status(500).json({ error: 'Błąd odkrycia tematu' });
    }
});

//ostatnia strona użytkownika w temacie
router.get('/:id/state', requireAuth, isApproved, async (req, res) => {
    try {
        const state = await UserTopicState.findOne({
            userId: req.user.id,
            topicId: req.params.id,
        });
        if (!state) {
            return res.json({ lastPage: 1 });
        }
        res.json({ lastPage: state.lastPage });
    } catch (error) {
        console.error('Błąd:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/:id/state', requireAuth, isApproved, async (req, res) => {
    try {
        const { lastPage } = req.body;
        if (!lastPage || Number.isNaN(Number(lastPage))) {
            return res.status(400).json({ message: 'lastPage is required' });
        }
        const state = await UserTopicState.findOneAndUpdate(
            { userId: req.user.id, topicId: req.params.id },
            { lastPage: Number(lastPage), lastViewedAt: new Date() },
            { upsert: true, new: true }
        );
        res.json({ lastPage: state.lastPage });
    } catch (error) {
        console.error('Błąd:', error);
        res.status(500).json({ error: 'Server error' });
    }
});


router.delete('/:id',isAdmin,async(req,res)=>{
    try{
        const topic=await Topic.findById(req.params.id)
        if(!topic){return res.status(404).json({message:'Topic not found'})}
        await topic.deleteOne()
        res.json({message:'Topic deleted'})
    }catch(error){
        console.error('Błąd:', error);
        res.status(500).json({ error: 'Server error' });
    }
})

module.exports = router;
