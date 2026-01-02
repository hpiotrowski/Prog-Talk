const { Schema, model } = require('mongoose');

const tagSchema = new Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 64,
    },
    description: {
        type: String,
        default: '',
    },
    topicId: {
        type: Schema.Types.ObjectId,
        ref: 'Topic',
        default: null,
        index: true,
    },
    createdBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
});

tagSchema.index({ topicId: 1, name: 1 }, { unique: true });

const Tag = model('Tag', tagSchema);
module.exports = Tag;
