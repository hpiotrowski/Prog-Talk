const { Schema, model } = require('mongoose');

const topicModeratorSchema = new Schema({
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
    promotedBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        default: null,
    },
    isMain: {
        type: Boolean,
        default: false,
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
});

topicModeratorSchema.index({ topicId: 1, userId: 1 }, { unique: true });

const TopicModerator = model('TopicModerator', topicModeratorSchema);
module.exports = TopicModerator;
