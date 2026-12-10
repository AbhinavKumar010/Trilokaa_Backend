import mongoose from 'mongoose';
import Channel from '../models/channel.js';

const editableFields = ['name', 'description', 'category', 'privacy'];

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

export const createChannel = async (req, res) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({
        message: 'Channel name must be between 2 and 80 characters',
      });
    }

    const channel = await Channel.create({
      owner: req.user._id,
      name,
      description: req.body.description || '',
      category: req.body.category || 'Uncategorized',
      privacy: req.body.privacy || 'public',
      profileImage: req.body.profileImage || '',
      bannerImage: req.body.bannerImage || '',
    });

    return res.status(201).json({ channel });
  } catch (error) {
    console.error('Create channel error:', error);
    return res.status(400).json({ message: error.message || 'Failed to create channel' });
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
    return res.status(400).json({ message: error.message || 'Failed to update channel' });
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