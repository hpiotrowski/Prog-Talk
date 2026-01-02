const { Schema, model } = require('mongoose');

const userTopicStateSchema = new Schema({
    userId: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true,
    },
    topicId: {
        type: Schema.Types.ObjectId,
        ref: 'Topic',
        required: true,
        index: true,
    },
    lastPage: {
        type: Number,
        default: 1,
        min: 1,
    },
    lastViewedAt: {
        type: Date,
        default: Date.now,
    },
});

userTopicStateSchema.index({ userId: 1, topicId: 1 }, { unique: true });

const UserTopicState = model('UserTopicState', userTopicStateSchema);
module.exports = UserTopicState;
