const express = require('express');
const router = express.Router();
const Post = require('../schemas/Post');
const Topic = require('../schemas/Topic');
const User = require('../schemas/User');
const requireAuth = require('../middleware/requireAuth');
const checkTopicBlock = require('../middleware/checkTopicBlock');
const isApproved = require('../middleware/isApproved');

async function isAdminUser(userId) {
    const user = await User.findById(userId).select('role');
    return !!(user && user.role === 'admin');
}

router.get('/topic/:id', requireAuth, isApproved, async (req, res) => {
    const { page = '1', limit = '20' } = req.query;
    const order = req.query.sort
    let createdAtSort = -1
    if (order === 'latest') { createdAtSort = -1 } else if (order === 'oldest') { createdAtSort = 1 }
    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);

    try {
        const topic = await Topic.findById(req.params.id).select('isHidden');
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found' });
        }
        const admin = await isAdminUser(req.user.id);
        if (topic.isHidden && !admin) {
            return res.status(403).json({ message: 'Topic is hidden' });
        }

        const filter = { topicId: req.params.id };
        if (!admin) filter.isDeleted = false;
        const [items, total] = await Promise.all([
            Post.find(filter)
                .sort({ createdAt: createdAtSort })
                .skip((pageNum - 1) * limitNum)
                .limit(limitNum)
                .populate('linkedPostIds', 'title')
                .populate('authorId', 'username')
                .lean(),
            Post.countDocuments(filter),
        ]);

        const userId = req.user.id;
        const mappedItems = items.map((post) => {
            const likes = Array.isArray(post.likes) ? post.likes : [];
            const { likes: _ignored, ...rest } = post;
            return {
                ...rest,
                likesCount: likes.length,
                likedByMe: likes.some((id) => id.toString() === userId),
            };
        });

        res.json({ items: mappedItems, page: pageNum, limit: limitNum, total });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/topic/:id/all', requireAuth, isApproved, async (req, res) => {
    try {
        const topic = await Topic.findById(req.params.id).select('isHidden');
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found' });
        }
        if (topic.isHidden) {
            const admin = await isAdminUser(req.user.id);
            if (!admin) {
                return res.status(403).json({ message: 'Topic is hidden' });
            }
        }
        const posts = await Post.find({ topicId: req.params.id, isDeleted: false })
            .select('title')
            .sort({ createdAt: -1 })
            .lean();
        res.json(posts);
    } catch (error) {
        console.error('Error fetching all posts:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/topic/:topicId/post/:postId/page', requireAuth, isApproved, async (req, res) => {
    const { limit = '20', sort = 'latest' } = req.query;
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);

    try {
        const post = await Post.findById(req.params.postId);
        const admin = await isAdminUser(req.user.id);
        if (!post || (post.isDeleted && !admin)) {
            return res.status(404).json({ message: 'Post not found' });
        }


        if (post.topicId.toString() !== req.params.topicId) {
            return res.status(400).json({ message: 'Post does not belong to this topic' });
        }

        const topic = await Topic.findById(req.params.topicId).select('isHidden');
        if (topic && topic.isHidden) {
            const admin = await isAdminUser(req.user.id);
            if (!admin) {
                return res.status(403).json({ message: 'Topic is hidden' });
            }
        }

        const filter = { topicId: req.params.topicId };
        if (!admin) filter.isDeleted = false;
        let position = 0;

        if (sort === 'latest') {
            position = await Post.countDocuments({
                ...filter,
                createdAt: { $gt: post.createdAt }
            });
        } else {

            position = await Post.countDocuments({
                ...filter,
                createdAt: { $lt: post.createdAt }
            });
        }

        const page = Math.floor(position / limitNum) + 1;
        res.json({ page });

    } catch (err) {
        console.error('Error calculating page:', err);
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/topic/:id', requireAuth, isApproved, checkTopicBlock, async (req, res) => {
    const { title, content, code, tags, linkedPostIds } = req.body;
    if (!title || !content) {
        return res.status(400).json({ message: 'title and content are required' });
    }

    try {
        const topic = await Topic.findById(req.params.id).select('isHidden isClosed');
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found' });
        }
        if (topic.isHidden) {
            const admin = await isAdminUser(req.user.id);
            if (!admin) {
                return res.status(403).json({ message: 'Topic is hidden' });
            }
        }
        if (topic.isClosed) {
            return res.status(403).json({ message: 'Topic is closed' });
        }

        const post = new Post({
            title,
            content,
            code: code || '',
            topicId: req.params.id,
            authorId: req.user.id,
            tags: Array.isArray(tags) ? tags : [],
            linkedPostIds: Array.isArray(linkedPostIds) ? linkedPostIds : [],
        });

        await post.save();
        res.status(201).json(post);
        const io = req.app.get('io')
        if (io) {
            io.to(req.params.id).emit('postCreated', post)
        }
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Failed to create post' });
    }
});

router.get('/:id', requireAuth, isApproved, async (req, res) => {
    try {
        const post = await Post.findById(req.params.id).lean();
        const admin = await isAdminUser(req.user.id);
        if (!post || (post.isDeleted && !admin)) {
            return res.status(404).json({ message: 'Post not found' });
        }
        const topic = await Topic.findById(post.topicId).select('isHidden');
        if (topic && topic.isHidden) {
            const admin = await isAdminUser(req.user.id);
            if (!admin) {
                return res.status(403).json({ message: 'Topic is hidden' });
            }
        }
        const likes = Array.isArray(post.likes) ? post.likes : [];
        const { likes: _ignored, ...rest } = post;
        res.json({
            ...rest,
            likesCount: likes.length,
            likedByMe: likes.some((id) => id.toString() === req.user.id),
        });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

router.patch('/:id', requireAuth, isApproved, async (req, res) => {
    try {
        const post = await Post.findById(req.params.id);
        if (!post || post.isDeleted) {
            return res.status(404).json({ message: 'Post not found' });
        }
        const topic = await Topic.findById(post.topicId).select('isHidden');
        if (topic && topic.isHidden) {
            const admin = await isAdminUser(req.user.id);
            if (!admin) {
                return res.status(403).json({ message: 'Topic is hidden' });
            }
        }

        if (post.authorId.toString() !== req.user.id) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        const { title, content, code, tags, linkedPostIds } = req.body;
        if (title !== undefined) post.title = title;
        if (content !== undefined) post.content = content;
        if (code !== undefined) post.code = code;
        if (Array.isArray(tags)) post.tags = tags;
        if (Array.isArray(linkedPostIds)) post.linkedPostIds = linkedPostIds;
        post.updatedAt = new Date();

        await post.save();
        res.json(post);
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Failed to update post' });
    }
});

router.delete('/:id', requireAuth, isApproved, async (req, res) => {
    try {
        const post = await Post.findById(req.params.id);
        if (!post || post.isDeleted) {
            return res.status(404).json({ message: 'Post not found' });
        }
        const topic = await Topic.findById(post.topicId).select('isHidden');
        if (topic && topic.isHidden) {
            const admin = await isAdminUser(req.user.id);
            if (!admin) {
                return res.status(403).json({ message: 'Topic is hidden' });
            }
        }

        const admin = await isAdminUser(req.user.id);
        if (post.authorId.toString() !== req.user.id && !admin) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        post.isDeleted = true;
        post.deletedAt = new Date();
        post.deletedBy = req.user.id;
        await post.save();

        res.json({ message: 'Post deleted' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Failed to delete post' });
    }
});

router.post('/:id/like', requireAuth, isApproved, async (req, res) => {
    try {
        const post = await Post.findById(req.params.id);
        if (!post || post.isDeleted) {
            return res.status(404).json({ message: 'Post not found' });
        }
        const topic = await Topic.findById(post.topicId).select('isHidden');
        if (topic && topic.isHidden) {
            const admin = await isAdminUser(req.user.id);
            if (!admin) {
                return res.status(403).json({ message: 'Topic is hidden' });
            }
        }

        const userId = req.user.id;
        const alreadyLiked = post.likes.some((id) => id.toString() === userId);
        if (alreadyLiked) {
            post.likes = post.likes.filter((id) => id.toString() !== userId);
        } else {
            post.likes.push(userId);
        }
        await post.save();


        const io = req.app.get('io');
        if (io) {
            io.to(post.topicId.toString()).emit('postLiked', {
                postId: post._id,
                likesCount: post.likes.length,
            });
        }

        res.json({ liked: !alreadyLiked, likesCount: post.likes.length });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Failed to like post' });
    }
});

module.exports = router;
