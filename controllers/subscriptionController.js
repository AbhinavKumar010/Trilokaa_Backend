import mongoose from "mongoose";
import User from "../models/user.js";
import Video from "../models/video.js";
import { getPrivateChannelOwnerIds } from "../utils/channelVisibility.js";

const isValidUserId = (id) => mongoose.isValidObjectId(id);

export const toggleSubscription = async (req, res) => {
  try {
    const channelUserId = req.params.id;
    if (!isValidUserId(channelUserId)) {
      return res.status(400).json({ message: "Invalid channel ID" });
    }

    if (String(req.user._id) === channelUserId) {
      return res.status(400).json({ message: "You cannot subscribe to your own channel" });
    }

    const channelUser = await User.findById(channelUserId).select("_id");
    if (!channelUser) {
      return res.status(404).json({ message: "Channel not found" });
    }

    const existing = await User.exists({
      _id: req.user._id,
      subscriptions: channelUser._id,
    });
    const update = existing
      ? { $pull: { subscriptions: channelUser._id } }
      : { $addToSet: { subscriptions: channelUser._id } };

    await User.updateOne({ _id: req.user._id }, update);

    const [subscriberCount, currentSubscription] = await Promise.all([
      User.countDocuments({ subscriptions: channelUser._id }),
      User.exists({ _id: req.user._id, subscriptions: channelUser._id }),
    ]);

    return res.json({
      isSubscribed: Boolean(currentSubscription),
      subscriberCount,
    });
  } catch (error) {
    console.error("Subscription update error:", error);
    return res.status(500).json({ message: "Failed to update subscription" });
  }
};

export const checkSubscription = async (req, res) => {
  try {
    const channelUserId = req.params.id;
    if (!isValidUserId(channelUserId)) {
      return res.status(400).json({ message: "Invalid channel ID" });
    }

    const [isSubscribed, subscriberCount] = await Promise.all([
      User.exists({ _id: req.user._id, subscriptions: channelUserId }),
      User.countDocuments({ subscriptions: channelUserId }),
    ]);

    return res.json({ isSubscribed: Boolean(isSubscribed), subscriberCount });
  } catch (error) {
    console.error("Subscription check error:", error);
    return res.status(500).json({ message: "Failed to check subscription" });
  }
};

export const getSubscriptions = async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select("subscriptions")
      .populate({ path: "subscriptions", select: "username createdAt" })
      .lean();

    const subscriptions = user?.subscriptions || [];
    const ids = subscriptions.map((subscription) => subscription._id);
    const subscriberCounts = await User.aggregate([
      { $match: { subscriptions: { $in: ids } } },
      { $unwind: "$subscriptions" },
      { $match: { subscriptions: { $in: ids } } },
      { $group: { _id: "$subscriptions", count: { $sum: 1 } } },
    ]);
    const countByUserId = new Map(
      subscriberCounts.map(({ _id, count }) => [String(_id), count])
    );

    return res.json({
      subscriptions: subscriptions.map((subscription) => ({
        ...subscription,
        channelName: subscription.username,
        subscriberCount: countByUserId.get(String(subscription._id)) || 0,
      })),
    });
  } catch (error) {
    console.error("Get subscriptions error:", error);
    return res.status(500).json({ message: "Failed to fetch subscriptions" });
  }
};

export const getSubscriptionFeed = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("subscriptions").lean();
    const uploaderIds = (user?.subscriptions || []).map(String);
    const privateChannelOwnerIds = await getPrivateChannelOwnerIds();
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 12, 1), 100);
    const filter = {
      uploaderId: {
        $in: uploaderIds,
        $nin: privateChannelOwnerIds,
      },
    };

    const [videos, total] = await Promise.all([
      Video.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Video.countDocuments(filter),
    ]);

    return res.json({ videos, total, page, pages: Math.ceil(total / limit) });
  } catch (error) {
    console.error("Subscription feed error:", error);
    return res.status(500).json({ message: "Failed to fetch subscription feed" });
  }
};
