const { Schema, model } = require('mongoose');


const postSchema = new Schema({
    title: {
        type: String,
        required: true,
        trim: true,
        maxlength: 200,
    },
    content: {
        type: String,
        required: true,
        maxlength: 5000,
    },
    code: {
        type: String,
        default: '',
    },
    topicId: {
        type: Schema.Types.ObjectId,
        ref: 'Topic',
        required: true,
        index: true,
    },
    authorId: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true,
    },
    tags: {
        type: [{ type: Schema.Types.ObjectId, ref: 'Tag' }],
        default: [],
    },
    linkedPostIds: {
        type: [{ type: Schema.Types.ObjectId, ref: 'Post' }],
        default: [],
    },
    likes: {
        type: [{ type: Schema.Types.ObjectId, ref: 'User' }],
        default: [],
    },
    isDeleted: {
        type: Boolean,
        default: false,
    },
    deletedAt: {
        type: Date,
        default: null,
    },
    deletedBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        default: null,
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
    updatedAt: {
        type: Date,
        default: Date.now,
    },
});

const Post = model('Post', postSchema);
module.exports = Post;
