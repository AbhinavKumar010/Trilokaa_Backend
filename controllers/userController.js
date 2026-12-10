import Video from "../models/video.js";
import User from "../models/user.js";
import Channel from "../models/channel.js";
import mongoose from "mongoose";
import { getPrivateChannelOwnerIds } from "../utils/channelVisibility.js";

export const getUserById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }
    if ((await getPrivateChannelOwnerIds()).includes(String(req.params.id))) {
      return res.status(404).json({ message: "Channel not found" });
    }

    const user = await User.findById(req.params.id)
      .select("username channelName channelDescription profilePicture createdAt")
      .lean();
    if (!user) {
      return res.status(404).json({ message: "Channel not found" });
    }

    const channel = await Channel.findOne({
      owner: user._id,
      privacy: "public",
    })
      .sort({ createdAt: -1 })
      .lean();
    const subscriberCount = await User.countDocuments({ subscriptions: user._id });

    return res.json({
      user: {
        _id: user._id,
        username: user.username,
        channelName: user.channelName || channel?.name || user.username,
        channelDescription: user.channelDescription || channel?.description || "",
        profilePicture: user.profilePicture || channel?.profileImage || "",
        subscriberCount,
        createdAt: channel?.createdAt || user.createdAt,
      },
    });
  } catch (error) {
    console.error("Get user error:", error);
    return res.status(500).json({ message: "Error fetching channel" });
  }
};

export const updateUserProfile = async (req, res) => {
  try {
    const updates = {};
    for (const field of ["channelName", "channelDescription", "profilePicture"]) {
      if (typeof req.body[field] === "string") {
        updates[field] = req.body[field].trim();
      }
    }

    if (updates.channelName && updates.channelName.length > 80) {
      return res.status(400).json({ message: "Channel name must be 80 characters or fewer" });
    }
    if (updates.channelDescription && updates.channelDescription.length > 1000) {
      return res.status(400).json({ message: "Description must be 1000 characters or fewer" });
    }
    if (updates.profilePicture && updates.profilePicture.length > 2048) {
      return res.status(400).json({ message: "Profile picture URL is too long" });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true, runValidators: true }
    ).select("-password");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.json({
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        channelName: user.channelName || user.username,
        channelDescription: user.channelDescription || "",
        profilePicture: user.profilePicture || "",
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error("Update profile error:", error);
    return res.status(500).json({ message: "Failed to update profile" });
  }
};

export const getUserLibrary = async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select("watchHistory watchLater")
      .populate({
        path: "watchHistory.video",
        select: "title thumbnailUrl videoUrl views uploader uploaderId createdAt",
      })
      .populate({
        path: "watchLater",
        select: "title thumbnailUrl videoUrl views uploader uploaderId createdAt",
      })
      .lean();

    const likedVideos = await Video.find({ likedBy: req.user._id })
      .sort({ updatedAt: -1 })
      .lean();

    return res.json({
      watchHistory: (user?.watchHistory || []).filter((item) => item.video),
      watchLater: (user?.watchLater || []).filter(Boolean),
      likedVideos,
    });
  } catch (error) {
    console.error("Get user library error:", error);
    return res.status(500).json({ message: "Failed to fetch user library" });
  }
};

export const addVideoToWatchLater = async (req, res) => {
  try {
    const { videoId } = req.params;
    if (!mongoose.isValidObjectId(videoId)) {
      return res.status(400).json({ message: "Invalid video ID" });
    }

    if (!(await Video.exists({ _id: videoId }))) {
      return res.status(404).json({ message: "Video not found" });
    }

    await User.updateOne(
      { _id: req.user._id },
      { $addToSet: { watchLater: videoId } }
    );
    return res.json({ isSaved: true });
  } catch (error) {
    console.error("Save video for later error:", error);
    return res.status(500).json({ message: "Failed to save video for later" });
  }
};

export const removeVideoFromWatchLater = async (req, res) => {
  try {
    const { videoId } = req.params;
    if (!mongoose.isValidObjectId(videoId)) {
      return res.status(400).json({ message: "Invalid video ID" });
    }

    await User.updateOne(
      { _id: req.user._id },
      { $pull: { watchLater: videoId } }
    );
    return res.json({ isSaved: false });
  } catch (error) {
    console.error("Remove video from watch later error:", error);
    return res.status(500).json({ message: "Failed to remove video from watch later" });
  }
};

export const getUserVideos = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }
    if ((await getPrivateChannelOwnerIds()).includes(String(id))) {
      return res.status(404).json({ message: "Channel not found" });
    }

    const videos = await Video.find({ uploaderId: String(id) })
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ videos });
  } catch (error) {
    console.error("Get user videos error:", error);
    return res.status(500).json({ message: "Error fetching user videos" });
  }
};
