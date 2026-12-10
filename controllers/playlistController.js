import mongoose from "mongoose";
import Playlist from "../models/playlist.js";
import Video from "../models/video.js";

const playlistQuery = (filter) =>
  Playlist.find(filter)
    .sort({ createdAt: -1 })
    .populate("videos", "title thumbnailUrl videoUrl views createdAt uploader uploaderId");

export const getPlaylists = async (req, res) => {
  try {
    const playlists = await playlistQuery({ owner: req.user._id }).lean();
    return res.json({ playlists });
  } catch (error) {
    console.error("Get playlists error:", error);
    return res.status(500).json({ message: "Failed to fetch playlists" });
  }
};

export const createPlaylist = async (req, res) => {
  try {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    if (!name || name.length > 80) {
      return res.status(400).json({ message: "Playlist name must be between 1 and 80 characters" });
    }

    const playlist = await Playlist.create({ owner: req.user._id, name });
    return res.status(201).json({ playlist });
  } catch (error) {
    console.error("Create playlist error:", error);
    return res.status(500).json({ message: "Failed to create playlist" });
  }
};

export const deletePlaylist = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid playlist ID" });
    }

    const playlist = await Playlist.findOneAndDelete({
      _id: req.params.id,
      owner: req.user._id,
    });
    if (!playlist) {
      return res.status(404).json({ message: "Playlist not found" });
    }

    return res.status(204).end();
  } catch (error) {
    console.error("Delete playlist error:", error);
    return res.status(500).json({ message: "Failed to delete playlist" });
  }
};

export const addVideoToPlaylist = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id) || !mongoose.isValidObjectId(req.body.videoId)) {
      return res.status(400).json({ message: "Invalid playlist or video ID" });
    }

    const videoExists = await Video.exists({ _id: req.body.videoId });
    if (!videoExists) {
      return res.status(404).json({ message: "Video not found" });
    }

    const playlist = await Playlist.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      { $addToSet: { videos: req.body.videoId } },
      { new: true }
    ).populate("videos", "title thumbnailUrl videoUrl views createdAt uploader uploaderId");

    if (!playlist) {
      return res.status(404).json({ message: "Playlist not found" });
    }

    return res.json({ playlist });
  } catch (error) {
    console.error("Add video to playlist error:", error);
    return res.status(500).json({ message: "Failed to add video to playlist" });
  }
};
