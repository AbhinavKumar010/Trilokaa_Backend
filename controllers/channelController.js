import mongoose from 'mongoose';
import Channel from '../models/channel.js';
import User from '../models/user.js';
import Video from '../models/video.js';

const editableFields = ['name', 'description', 'category', 'privacy'];

export const searchPublicChannels = async (req, res) => {
  try {
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const filter = { privacy: 'public' };

    if (search) {
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { name: { $regex: escapedSearch, $options: 'i' } },
        { description: { $regex: escapedSearch, $options: 'i' } },
        { category: { $regex: escapedSearch, $options: 'i' } },
      ];
    }

    const channels = await Channel.find(filter)
      .select('owner name description category profileImage bannerImage createdAt')
      .populate('owner', 'username channelName profilePicture')
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    return res.json({ channels });
  } catch (error) {
    console.error('Search channels error:', error);
    return res.status(500).json({ message: 'Failed to search channels' });
  }
};

export const getChannels = async (req, res) => {
  try {
    const channels = await Channel.find({ owner: req.user._id })
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ channels });
  } catch (error) {
    console.error('Get channels error:', error);
    return res.status(500).json({ message: 'Failed to fetch channels' });
  }
};

export const getChannelAnalytics = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid channel ID' });
    }

    const channel = await Channel.findOne({
      _id: req.params.id,
      owner: req.user._id,
    }).lean();
    if (!channel) {
      return res.status(404).json({ message: 'Channel not found' });
    }

    const videos = await Video.find({ uploaderId: String(req.user._id) })
      .select('+likedBy')
      .sort({ views: -1, createdAt: -1 })
      .limit(10)
      .lean();
    const [videoCount, totalViews, subscriberCount] = await Promise.all([
      Video.countDocuments({ uploaderId: String(req.user._id) }),
      Video.aggregate([
        { $match: { uploaderId: String(req.user._id) } },
        { $group: { _id: null, views: { $sum: '$views' } } },
      ]),
      User.countDocuments({ subscriptions: req.user._id }),
    ]);

    return res.json({
      channel,
      overview: {
        totalViews: totalViews[0]?.views || 0,
        totalVideos: videoCount,
        totalSubscribers: subscriberCount,
      },
      topVideos: videos.map((video) => ({
        _id: video._id,
        title: video.title,
        views: video.views || 0,
        likeCount: video.likedBy?.length || 0,
        createdAt: video.createdAt,
      })),
    });
  } catch (error) {
    console.error('Get channel analytics error:', error);
    return res.status(500).json({ message: 'Failed to fetch channel analytics' });
  }
};

export const createChannel = async (req, res) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const description = typeof req.body.description === 'string'
      ? req.body.description.trim()
      : '';
    const category = typeof req.body.category === 'string'
      ? req.body.category.trim()
      : 'Uncategorized';
    const privacy = req.body.privacy || 'public';
    const profileImage = typeof req.body.profileImage === 'string' ? req.body.profileImage : '';
    const bannerImage = typeof req.body.bannerImage === 'string' ? req.body.bannerImage : '';

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({
        message: 'Channel name must be between 2 and 80 characters',
      });
    }
    if (description.length > 1000 || category.length > 50) {
      return res.status(400).json({ message: 'Channel description or category is too long' });
    }
    if (!['public', 'private'].includes(privacy)) {
      return res.status(400).json({ message: 'Privacy must be public or private' });
    }

    const channel = await Channel.create({
      owner: req.user._id,
      name,
      description,
      category,
      privacy,
      profileImage,
      bannerImage,
    });

    return res.status(201).json({ channel });
  } catch (error) {
    console.error('Create channel error:', error);
    const isValidationError = error.name === 'ValidationError';
    return res.status(isValidationError ? 400 : 500).json({
      message: isValidationError ? error.message : 'Failed to create channel',
    });
  }
};

export const updateChannel = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid channel ID' });
    }

    const updates = {};
    for (const field of editableFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (updates.name !== undefined) {
      updates.name = String(updates.name).trim();
      if (updates.name.length < 2 || updates.name.length > 80) {
        return res.status(400).json({
          message: 'Channel name must be between 2 and 80 characters',
        });
      }
    }

    if (updates.description !== undefined) {
      if (typeof updates.description !== 'string' || updates.description.length > 1000) {
        return res.status(400).json({ message: 'Description must be 1000 characters or fewer' });
      }
      updates.description = updates.description.trim();
    }

    if (updates.category !== undefined) {
      if (typeof updates.category !== 'string' || updates.category.length > 50) {
        return res.status(400).json({ message: 'Category must be 50 characters or fewer' });
      }
      updates.category = updates.category.trim();
    }

    if (updates.privacy && !['public', 'private'].includes(updates.privacy)) {
      return res.status(400).json({ message: 'Privacy must be public or private' });
    }

    const channel = await Channel.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!channel) {
      return res.status(404).json({ message: 'Channel not found' });
    }

    return res.json({ channel });
  } catch (error) {
    console.error('Update channel error:', error);
    const isValidationError = error.name === 'ValidationError';
    return res.status(isValidationError ? 400 : 500).json({
      message: isValidationError ? error.message : 'Failed to update channel',
    });
  }
};

export const deleteChannel = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid channel ID' });
    }

    const channel = await Channel.findOneAndDelete({
      _id: req.params.id,
      owner: req.user._id,
    });

    if (!channel) {
      return res.status(404).json({ message: 'Channel not found' });
    }

    return res.status(204).end();
  } catch (error) {
    console.error('Delete channel error:', error);
    return res.status(500).json({ message: 'Failed to delete channel' });
  }
};