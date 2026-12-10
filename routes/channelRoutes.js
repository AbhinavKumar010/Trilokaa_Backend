import express from 'express';
import {
  createChannel,
  deleteChannel,
  getChannels,
  updateChannel,
} from '../controllers/channelController.js';
import { requireAuth } from '../middleware/requireAuth.js';

const router = express.Router();

router.use(requireAuth);
router.get('/', getChannels);
router.post('/', createChannel);
router.put('/:id', updateChannel);
router.delete('/:id', deleteChannel);

export default router;