const { Schema, model } = require('mongoose');

const topicBlockSchema = new Schema({
    topicId: {
        type: Schema.Types.ObjectId,
        ref: 'Topic',
        required: true,
        index: true,
    },
    userId: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true,
    },
    blockedBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    reason: {
        type: String,
        default: '',
    },
    allowedTopicIds: {
        type: [{ type: Schema.Types.ObjectId, ref: 'Topic' }],
        default: [],
    },
    isActive: {
        type: Boolean,
        default: true,
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
    revokedAt: {
        type: Date,
        default: null,
    },
    revokedBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        default: null,
    },
});

topicBlockSchema.index({ topicId: 1, userId: 1, isActive: 1 });

const TopicBlock = model('TopicBlock', topicBlockSchema);
module.exports = TopicBlock;
