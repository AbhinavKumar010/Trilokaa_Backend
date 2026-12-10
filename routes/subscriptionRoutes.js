import express from "express";
import {
  checkSubscription,
  getSubscriptionFeed,
  toggleSubscription,
} from "../controllers/subscriptionController.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = express.Router();

router.use(requireAuth);
router.get("/check/:id", checkSubscription);
router.get("/feed", getSubscriptionFeed);
router.post("/:id", toggleSubscription);

export default router;
