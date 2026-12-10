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
    if (!file.mimetype.startsWith("video/")) {
      return cb(null, false);
    }
    return cb(null, true);
  },
  limits: {
    fileSize: 100 * 1024 * 1024,
  },
});

router.get("/", optionalAuth, getVideos);
router.get("/:id", optionalAuth, getVideoById);
router.post("/:id/like", requireAuth, likeVideo);
router.post("/:id/dislike", requireAuth, dislikeVideo);
router.post("/", requireAuth, upload.single("video"), uploadVideo);

export default router;
