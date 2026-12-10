import Video from "../models/video.js";
import User from "../models/user.js";
import mongoose from "mongoose";
import { promises as fs } from "node:fs";
import { storeUploadedThumbnail, storeUploadedVideo } from "../config/storage.js";
import { getPrivateChannelOwnerIds } from "../utils/channelVisibility.js";

const serializeVideo = (video, userId) => {
  const result = video.toObject();
  const likedBy = result.likedBy || [];
  const dislikedBy = result.dislikedBy || [];

  delete result.likedBy;
  delete result.dislikedBy;

  return {
    ...result,
    likeCount: likedBy.length,
    dislikeCount: dislikedBy.length,
    isLikedByUser: userId ? likedBy.some((id) => id.equals(userId)) : false,
    isDislikedByUser: userId ? dislikedBy.some((id) => id.equals(userId)) : false,
  };
};

export const getVideos = async (req, res) => {
  try {
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 12, 1), 100);
    const filter = {};

    if (typeof req.query.category === "string" && req.query.category.trim()) {
      const escapedCategory = req.query.category.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.category = { $regex: `^${escapedCategory}$`, $options: "i" };
    }

    if (typeof req.query.search === "string" && req.query.search.trim()) {
      const escapedSearch = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { title: { $regex: escapedSearch, $options: "i" } },
        { description: { $regex: escapedSearch, $options: "i" } },
      ];
    }

    const privateChannelOwnerIds = await getPrivateChannelOwnerIds();
    filter.uploaderId = { $nin: privateChannelOwnerIds };

    const sort = req.query.sortBy === "views"
      ? { views: -1, createdAt: -1 }
      : { createdAt: -1 };
    const [videos, total] = await Promise.all([
      Video.find(filter)
        .select("+likedBy +dislikedBy")
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit),
      Video.countDocuments(filter),
    ]);

    res.json({
      videos: videos.map((video) => serializeVideo(video, req.user?._id)),
      total,
      page,
      pages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("Fetch videos error:", error);
    res.status(500).json({ message: "Failed to fetch videos" });
  }
};

export const getVideoById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid video ID" });
    }

    const privateChannelOwnerIds = await getPrivateChannelOwnerIds();
    const video = await Video.findOneAndUpdate(
      {
        _id: req.params.id,
        uploaderId: { $nin: privateChannelOwnerIds },
      },
      { $inc: { views: 1 } },
      { new: true }
    ).select("+likedBy +dislikedBy");
    if (!video) return res.status(404).json({ message: "Video not found" });

    if (req.user) {
      const user = await User.findById(req.user._id).select("watchHistory");
      const watchHistory = (user?.watchHistory || [])
        .filter((item) => String(item.video) !== String(video._id))
        .map((item) => ({ video: item.video, watchedAt: item.watchedAt }));
      watchHistory.unshift({ video: video._id, watchedAt: new Date() });
      await User.updateOne(
        { _id: req.user._id },
        { $set: { watchHistory: watchHistory.slice(0, 100) } }
      );
    }

    res.json(serializeVideo(video, req.user?._id));
  } catch (error) {
    console.error("Fetch video error:", error);
    res.status(500).json({ message: "Failed to fetch video" });
  }
};

export const uploadVideo = async (req, res) => {
  const uploadedFiles = [
    ...(req.files?.video || []),
    ...(req.files?.thumbnail || []),
  ];

  try {
    const videoFile = req.files?.video?.[0];
    const thumbnailFile = req.files?.thumbnail?.[0];
    if (!videoFile) {
      await Promise.all(uploadedFiles.map((file) => fs.rm(file.path, { force: true })));
      return res.status(400).json({ message: "Please upload a valid video file" });
    }

    const title = typeof req.body.title === "string" ? req.body.title.trim() : "";
    if (!title || title.length > 100) {
      await Promise.all(uploadedFiles.map((file) => fs.rm(file.path, { force: true })));
      return res.status(400).json({ message: "Title is required and must be 100 characters or fewer" });
    }
    if (thumbnailFile && thumbnailFile.size > 5 * 1024 * 1024) {
      await Promise.all(uploadedFiles.map((file) => fs.rm(file.path, { force: true })));
      return res.status(400).json({ message: "Thumbnail images must be 5 MB or smaller" });
    }
    const description = typeof req.body.description === "string"
      ? req.body.description.trim()
      : "";
    const category = typeof req.body.category === "string"
      ? req.body.category.trim()
      : "Other";
    const tags = typeof req.body.tags === "string"
      ? req.body.tags.split(",").map((tag) => tag.trim()).filter(Boolean)
      : [];
    if (description.length > 5000 || category.length > 50 || tags.length > 20 || tags.some((tag) => tag.length > 50)) {
      await Promise.all(uploadedFiles.map((file) => fs.rm(file.path, { force: true })));
      return res.status(400).json({ message: "Video description, category, or tags exceed their allowed limits" });
    }

    const { videoUrl } = await storeUploadedVideo(videoFile);
    const { thumbnailUrl = "" } = thumbnailFile
      ? await storeUploadedThumbnail(thumbnailFile)
      : {};

    const newVideo = new Video({
      title,
      description,
      uploader: req.user.username,
      uploaderId: String(req.user._id),
      category,
      tags,
      videoUrl,
      thumbnailUrl,
      views: 0,
    });

    const savedVideo = await newVideo.save();
    res.status(201).json(savedVideo);
  } catch (error) {
    await Promise.all(uploadedFiles.map((file) => fs.rm(file.path, { force: true })));
    console.error("Upload video error:", error);
    res.status(error.status || 500).json({
      message: error.status === 503
        ? error.message
        : "Failed to upload video",
    });
  }
};

const updateReaction = async (req, res, reaction) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid video ID" });
    }

    const video = await Video.findById(req.params.id).select("+likedBy +dislikedBy");
    if (!video) {
      return res.status(404).json({ message: "Video not found" });
    }

    const reactionField = reaction === "like" ? "likedBy" : "dislikedBy";
    const oppositeField = reaction === "like" ? "dislikedBy" : "likedBy";
    const userId = req.user._id;
    const alreadyReacted = video[reactionField].some((id) => id.equals(userId));
    const update = { $pull: { [oppositeField]: userId } };

    if (alreadyReacted) {
      update.$pull[reactionField] = userId;
    } else {
      update.$addToSet = { [reactionField]: userId };
    }

    const updatedVideo = await Video.findByIdAndUpdate(req.params.id, update, {
      new: true,
    }).select("+likedBy +dislikedBy");

    return res.json({
      isLiked: updatedVideo.likedBy.some((id) => id.equals(userId)),
      isDisliked: updatedVideo.dislikedBy.some((id) => id.equals(userId)),
      likeCount: updatedVideo.likedBy.length,
      dislikeCount: updatedVideo.dislikedBy.length,
    });
  } catch (error) {
    console.error(`Video ${reaction} error:`, error);
    return res.status(500).json({ message: `Failed to ${reaction} video` });
  }
};

export const likeVideo = (req, res) => updateReaction(req, res, "like");
export const dislikeVideo = (req, res) => updateReaction(req, res, "dislike");
