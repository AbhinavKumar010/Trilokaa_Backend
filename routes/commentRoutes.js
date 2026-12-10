import express from "express";
import {
  createCommentReply,
  createComment,
  getVideoComments,
  toggleCommentLike,
} from "../controllers/commentController.js";
import { optionalAuth, requireAuth } from "../middleware/requireAuth.js";

const router = express.Router();

router.get("/video/:videoId", optionalAuth, getVideoComments);
router.post("/", requireAuth, createComment);
router.post("/:id/replies", requireAuth, createCommentReply);
router.post("/:id/like", requireAuth, toggleCommentLike);

export default router;
