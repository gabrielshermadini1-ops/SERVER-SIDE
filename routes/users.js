import { Router } from 'express';
import mongoose from 'mongoose';
import User from '../models/User.js';
import authMiddleware, { adminMiddleware } from '../middleware/auth.js';

const router = Router();

router.use(authMiddleware, adminMiddleware);

router.get('/', async (req, res) => {
  try {
    const users = await User.find()
      .select('-passwordHash')
      .sort({ createdAt: -1 });
    return res.json(users);
  } catch (error) {
    console.error('Failed to fetch users:', error.message);
    return res.status(500).json({ message: 'Failed to fetch users' });
  }
});

router.patch('/:id/role', async (req, res) => {
  const id = req.params.id?.trim();
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid user ID' });
  }

  const nextRole = typeof req.body?.role === 'string' ? req.body.role.trim() : '';
  if (!['user', 'admin'].includes(nextRole)) {
    return res.status(400).json({ message: 'Role must be either "user" or "admin"' });
  }

  if (id === String(req.user?.userId || '') && nextRole !== 'admin') {
    return res.status(400).json({ message: 'You cannot remove your own admin role' });
  }

  try {
    const updatedUser = await User.findByIdAndUpdate(
      id,
      { role: nextRole },
      { new: true, runValidators: true }
    ).select('-passwordHash');

    if (!updatedUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    return res.json(updatedUser);
  } catch (error) {
    console.error('Failed to update user role:', error.message);
    return res.status(500).json({ message: 'Failed to update user role' });
  }
});

router.post('/:id/warn', async (req, res) => {
  const id = req.params.id?.trim();
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid user ID' });
  }

  if (id === String(req.user?.userId || '')) {
    return res.status(400).json({ message: 'You cannot warn yourself' });
  }

  const rawMessage = req.body?.message;
  if (typeof rawMessage !== 'string' || !rawMessage.trim()) {
    return res.status(400).json({ message: 'Warning message is required' });
  }

  const trimmedMessage = rawMessage.trim();
  if (trimmedMessage.length < 3 || trimmedMessage.length > 300) {
    return res.status(400).json({
      message: 'Warning message must be between 3 and 300 characters',
    });
  }

  try {
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.warnings.push({
      message: trimmedMessage,
      createdAt: new Date(),
    });
    await user.save();

    const safeUser = user.toObject();
    delete safeUser.passwordHash;
    return res.status(201).json(safeUser);
  } catch (error) {
    console.error('Failed to warn user:', error.message);
    return res.status(500).json({ message: 'Failed to issue warning' });
  }
});

router.delete('/:id', async (req, res) => {
  const id = req.params.id?.trim();
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid user ID' });
  }

  if (id === String(req.user?.userId || '')) {
    return res.status(400).json({ message: 'You cannot delete your own account' });
  }

  try {
    const deletedUser = await User.findByIdAndDelete(id).select('-passwordHash');
    if (!deletedUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    return res.json({ message: 'User deleted successfully', _id: deletedUser._id });
  } catch (error) {
    console.error('Failed to delete user:', error.message);
    return res.status(500).json({ message: 'Failed to delete user' });
  }
});

export default router;
