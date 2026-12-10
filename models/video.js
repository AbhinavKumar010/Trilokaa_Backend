import mongoose from "mongoose";

const videoSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 5000 },
    thumbnailUrl: { type: String, maxlength: 2048 },
    videoUrl: { type: String, required: true },
    uploader: { type: String, default: "Unknown" },
    uploaderId: { type: String, default: "" },
    category: { type: String, default: "Other", trim: true, maxlength: 50 },
    tags: [{ type: String, trim: true }],
    views: { type: Number, default: 0 },
    likedBy: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      default: [],
      select: false,
    },
    dislikedBy: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      default: [],
      select: false,
    },
  },
  { timestamps: true }
);

const Video = mongoose.model("Video", videoSchema);

export default Video;
