import express from "express";
import { getSubscriptions } from "../controllers/subscriptionController.js";
import {
  getUserLibrary,
  getUserById,
  getUserVideos,
  addVideoToWatchLater,
  removeVideoFromWatchLater,
  updateUserProfile,
} from "../controllers/userController.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = express.Router();

router.get("/subscriptions", requireAuth, getSubscriptions);
router.put("/profile", requireAuth, updateUserProfile);
router.get("/library", requireAuth, getUserLibrary);
router.post("/watch-later/:videoId", requireAuth, addVideoToWatchLater);
router.delete("/watch-later/:videoId", requireAuth, removeVideoFromWatchLater);
router.get("/:id", getUserById);
router.get("/:id/videos", getUserVideos);

export default router;
