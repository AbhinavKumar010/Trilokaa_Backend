import mongoose from "mongoose";
import Comment from "../models/comment.js";
import Video from "../models/video.js";

const serializeComment = (comment, userId) => {
  const likedBy = comment.likedBy || [];
  delete comment.likedBy;
  return {
    ...comment,
    likeCount: likedBy.length,
    isLiked: Boolean(userId && likedBy.some((id) => String(id) === String(userId))),
  };
};

export const getVideoComments = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.videoId)) {
      return res.status(400).json({ message: "Invalid video ID" });
    }

    const comments = await Comment.find({ video: req.params.videoId })
      .select("+likedBy")
      .sort({ createdAt: -1 })
      .populate("author", "username")
      .populate("replies.author", "username")
      .lean();

    return res.json({
      comments: comments.map((comment) => serializeComment(comment, req.user?._id)),
    });
  } catch (error) {
    console.error("Fetch comments error:", error);
    return res.status(500).json({ message: "Failed to fetch comments" });
  }
};

export const createComment = async (req, res) => {
  try {
    const content = typeof req.body.content === "string" ? req.body.content.trim() : "";
    if (!mongoose.isValidObjectId(req.body.videoId)) {
      return res.status(400).json({ message: "Invalid video ID" });
    }
    if (!content || content.length > 2000) {
      return res.status(400).json({ message: "Comment must be between 1 and 2000 characters" });
    }

    const videoExists = await Video.exists({ _id: req.body.videoId });
    if (!videoExists) {
      return res.status(404).json({ message: "Video not found" });
    }

    const comment = await Comment.create({
      video: req.body.videoId,
      author: req.user._id,
      content,
    });
    const populatedComment = await Comment.findById(comment._id)
      .populate("author", "username")
      .lean();

    return res.status(201).json({ ...populatedComment, likeCount: 0, isLiked: false });
  } catch (error) {
    console.error("Create comment error:", error);
    return res.status(500).json({ message: "Failed to create comment" });
  }
};

export const createCommentReply = async (req, res) => {
  try {
    const content = typeof req.body.content === "string" ? req.body.content.trim() : "";
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid comment ID" });
    }
    if (!content || content.length > 2000) {
      return res.status(400).json({ message: "Reply must be between 1 and 2000 characters" });
    }

    const comment = await Comment.findByIdAndUpdate(
      req.params.id,
      {
        $push: {
          replies: {
            author: req.user._id,
            content,
          },
        },
      },
      { new: true, runValidators: true }
    ).populate("replies.author", "username");

    if (!comment) {
      return res.status(404).json({ message: "Comment not found" });
    }

    const reply = comment.replies[comment.replies.length - 1];
    return res.status(201).json({ reply });
  } catch (error) {
    console.error("Create comment reply error:", error);
    return res.status(500).json({ message: "Failed to create reply" });
  }
};

export const toggleCommentLike = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid comment ID" });
    }

    const comment = await Comment.findById(req.params.id).select("+likedBy");
    if (!comment) {
      return res.status(404).json({ message: "Comment not found" });
    }

    const userId = req.user._id;
    const isLiked = comment.likedBy.some((id) => id.equals(userId));
    const updatedComment = await Comment.findByIdAndUpdate(
      comment._id,
      isLiked
        ? { $pull: { likedBy: userId } }
        : { $addToSet: { likedBy: userId } },
      { new: true }
    ).select("+likedBy");

    return res.json({
      isLiked: updatedComment.likedBy.some((id) => id.equals(userId)),
      likeCount: updatedComment.likedBy.length,
    });
  } catch (error) {
    console.error("Comment reaction error:", error);
    return res.status(500).json({ message: "Failed to update comment reaction" });
  }
};
