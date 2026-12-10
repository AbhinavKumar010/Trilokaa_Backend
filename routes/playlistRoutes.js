import express from "express";
import {
  addVideoToPlaylist,
  createPlaylist,
  deletePlaylist,
  getPlaylists,
} from "../controllers/playlistController.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = express.Router();

router.use(requireAuth);
router.get("/", getPlaylists);
router.post("/", createPlaylist);
router.post("/:id/videos", addVideoToPlaylist);
router.delete("/:id", deletePlaylist);

export default router;
