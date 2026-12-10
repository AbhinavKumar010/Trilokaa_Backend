import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/user.js';
import { getJwtSecret } from '../config/jwt.js';

export const requireAuth = async (req, res, next) => {
  const authorization = req.headers.authorization;

  if (!authorization?.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  const token = authorization.slice(7);
  let decoded;

  try {
    decoded = jwt.verify(token, getJwtSecret());
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }

  if (!mongoose.isValidObjectId(decoded.id)) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }

  try {
    const user = await User.findById(decoded.id).select('_id username');

    if (!user) {
      return res.status(401).json({ message: 'User not found' });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error('Authentication user lookup failed:', error);
    return res.status(500).json({ message: 'Unable to verify authenticated user' });
  }
};

export const optionalAuth = async (req, res, next) => {
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith('Bearer ')) {
    return next();
  }

  let decoded;
  try {
    decoded = jwt.verify(authorization.slice(7), getJwtSecret());
  } catch {
    return next();
  }

  if (!mongoose.isValidObjectId(decoded.id)) {
    return next();
  }

  try {
    const user = await User.findById(decoded.id).select('_id username');
    if (!user) {
      return next();
    }

    req.user = user;
    return next();
  } catch (error) {
    console.error('Optional authentication failed:', error);
    return next(error);
  }
};