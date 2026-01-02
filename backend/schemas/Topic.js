const { Schema, model } = require('mongoose');

const topicSchema = new Schema({
    name: {
        type: String,
        required: true,
    },
    description: {
        type: String,
        required: true,
    },
    parentId: {
        type: Schema.Types.ObjectId,
        ref: 'Topic',
        default: null,
    },
    ancestors: {
        type: [{ type: Schema.Types.ObjectId, ref: 'Topic' }],
        default: [],
    },
    creator: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    moderators: {
        type: [{ type: Schema.Types.ObjectId, ref: 'User' }],
        default: [],
    },
    mainModerator: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        default: null,
    },
    isClosed: {
        type: Boolean,
        default: false,
    },
    closedAt: {
        type: Date,
        default: null,
    },
    closedBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        default: null,
    },
    isHidden: {
        type: Boolean,
        default: false,
    },
    hiddenAt: {
        type: Date,
        default: null,
    },
    hiddenBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        default: null,
    },
    likedBy: {
        type: [{ type: Schema.Types.ObjectId, ref: 'User' }],
        default: [],
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
  
});

const Topic = model('Topic', topicSchema);
module.exports = Topic;
