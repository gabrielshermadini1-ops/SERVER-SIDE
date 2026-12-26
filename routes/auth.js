import { Router } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import authMiddleware from '../middleware/auth.js';

const router = Router();
const SALT_ROUNDS = 10;
const JWT_EXPIRES_IN = '1h';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admina12r@gmail.com')
  .trim()
  .toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '123409876';

function validateCredentials(body, { requireMinLength = false } = {}) {
  if (!body || typeof body !== 'object') {
    return { error: 'Request body is required' };
  }

  const { email, password } = body;

  if (typeof email !== 'string' || !email.trim()) {
    return { error: 'Email is required' };
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(normalizedEmail)) {
    return { error: 'Invalid email format' };
  }

  if (typeof password !== 'string' || !password) {
    return { error: 'Password is required' };
  }

  if (requireMinLength && password.length < 6) {
    return { error: 'Password must be at least 6 characters long' };
  }

  return { email: normalizedEmail, password };
}

async function ensureAdminUser() {
  let adminUser = await User.findOne({ email: ADMIN_EMAIL });
  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, SALT_ROUNDS);

  if (!adminUser) {
    adminUser = await User.create({
      email: ADMIN_EMAIL,
      passwordHash,
      role: 'admin',
    });
  } else if (adminUser.role !== 'admin') {
    adminUser.role = 'admin';
    adminUser.passwordHash = passwordHash;
    await adminUser.save();
  }

  return adminUser;
}

function signAuthToken(user, jwtSecret) {
  const role = user.role || 'user';
  return jwt.sign(
    { userId: user._id.toString(), email: user.email, role },
    jwtSecret,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

router.post('/register', async (req, res) => {
  const { error: validationError, email, password } = validateCredentials(req.body, {
    requireMinLength: true,
  });
  if (validationError) {
    return res.status(400).json({ message: validationError });
  }

  if (email === ADMIN_EMAIL) {
    return res.status(409).json({ message: 'User with this email already exists' });
  }

  try {
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({ message: 'User with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await User.create({ email, passwordHash, role: 'user' });

    return res.status(201).json({
      message: 'User registered successfully',
      user: {
        _id: user._id,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'User with this email already exists' });
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    console.error('Error registering user:', error.message);
    return res.status(500).json({ message: 'Failed to register user' });
  }
});

router.post('/login', async (req, res) => {
  const { error: validationError, email, password } = validateCredentials(req.body);
  if (validationError) {
    return res.status(400).json({ message: validationError });
  }

  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    console.error('JWT_SECRET is not defined in server/.env');
    return res.status(500).json({ message: 'Server configuration error' });
  }

  try {
    let user;

    if (email === ADMIN_EMAIL) {
      if (password !== ADMIN_PASSWORD) {
        return res.status(401).json({ message: 'Invalid email or password' });
      }
      user = await ensureAdminUser();
    } else {
      user = await User.findOne({ email });
      if (!user) {
        return res.status(401).json({ message: 'Invalid email or password' });
      }

      const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
      if (!isPasswordValid) {
        return res.status(401).json({ message: 'Invalid email or password' });
      }
    }

    const role = user.role || 'user';
    const token = signAuthToken(user, jwtSecret);

    return res.json({
      message: 'Login successful',
      token,
      user: {
        _id: user._id,
        email: user.email,
        role,
        warnings: Array.isArray(user.warnings) ? user.warnings : [],
      },
    });
  } catch (error) {
    console.error('Error logging in user:', error.message);
    return res.status(500).json({ message: 'Failed to log in' });
  }
});

router.get('/me', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('-passwordHash');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    return res.json({
      _id: user._id,
      email: user.email,
      role: user.role || 'user',
      warnings: Array.isArray(user.warnings) ? user.warnings : [],
    });
  } catch (error) {
    console.error('Error fetching current user:', error.message);
    return res.status(500).json({ message: 'Failed to fetch user profile' });
  }
});

export default router;
