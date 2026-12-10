import express from "express";
import fs from "fs";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import {
  dislikeVideo,
  getVideos,
  getVideoById,
  likeVideo,
  uploadVideo,
} from "../controllers/videoController.js";
import { optionalAuth, requireAuth } from "../middleware/requireAuth.js";

const router = express.Router();
const uploadsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "uploads");
fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const safeName = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, `${Date.now()}-${safeName}`);
  },
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const isVideo = file.fieldname === "video" && file.mimetype.startsWith("video/");
    const isThumbnail = file.fieldname === "thumbnail" && file.mimetype.startsWith("image/");
    if (!isVideo && !isThumbnail) {
      const error = new Error("Upload a valid video and image thumbnail");
      error.status = 400;
      return cb(error);
    }
    return cb(null, true);
  },
  limits: {
    fileSize: 100 * 1024 * 1024,
    files: 2,
  },
});

router.get("/", optionalAuth, getVideos);
router.get("/:id", optionalAuth, getVideoById);
router.post("/:id/like", requireAuth, likeVideo);
router.post("/:id/dislike", requireAuth, dislikeVideo);
router.post(
  "/",
  requireAuth,
  upload.fields([
    { name: "video", maxCount: 1 },
    { name: "thumbnail", maxCount: 1 },
  ]),
  uploadVideo
);

export default router;
