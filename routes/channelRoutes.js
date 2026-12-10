import express from 'express';
import {
  createChannel,
  deleteChannel,
  getChannelAnalytics,
  getChannels,
  searchPublicChannels,
  updateChannel,
} from '../controllers/channelController.js';
import { requireAuth } from '../middleware/requireAuth.js';

const router = express.Router();

router.get('/search', searchPublicChannels);
router.use(requireAuth);
router.get('/', getChannels);
router.get('/:id/analytics', getChannelAnalytics);
router.post('/', createChannel);
router.put('/:id', updateChannel);
router.delete('/:id', deleteChannel);

export default router;