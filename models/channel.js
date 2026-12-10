import mongoose from 'mongoose';

const channelSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    category: {
      type: String,
      trim: true,
      default: 'Uncategorized',
      maxlength: 50,
    },
    privacy: {
      type: String,
      enum: ['public', 'private'],
      default: 'public',
    },
    profileImage: {
      type: String,
      trim: true,
      default: '',
      maxlength: 2800000,
    },
    bannerImage: {
      type: String,
      trim: true,
      default: '',
      maxlength: 2800000,
    },
    // Verification should be granted by trusted admin logic, not user edits.
    isVerified: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

channelSchema.index({ owner: 1, createdAt: -1 });

export default mongoose.model('Channel', channelSchema);