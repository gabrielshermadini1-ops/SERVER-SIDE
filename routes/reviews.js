import { Router } from 'express';
import mongoose from 'mongoose';
import Review from '../models/Review.js';
import authMiddleware from '../middleware/auth.js';

const router = Router();

function validateReviewPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body is required' };
  }

  const { rating, comment, productId } = body;

  if (
    rating === undefined ||
    rating === null ||
    rating === '' ||
    typeof rating === 'boolean'
  ) {
    return { error: 'Rating is required and must be between 1 and 5' };
  }

  const parsedRating = Number(rating);
  if (
    !Number.isInteger(parsedRating) ||
    parsedRating < 1 ||
    parsedRating > 5
  ) {
    return { error: 'Rating must be a whole number between 1 and 5' };
  }

  if (typeof comment !== 'string' || !comment.trim()) {
    return { error: 'Comment is required' };
  }

  const trimmedComment = comment.trim();
  if (trimmedComment.length < 3) {
    return { error: 'Comment must be at least 3 characters long' };
  }
  if (trimmedComment.length > 1000) {
    return { error: 'Comment cannot exceed 1000 characters' };
  }

  let normalizedProductId = null;
  if (productId !== undefined && productId !== null && productId !== '') {
    if (
      typeof productId !== 'string' ||
      !mongoose.Types.ObjectId.isValid(productId.trim())
    ) {
      return { error: 'Invalid productId' };
    }
    normalizedProductId = productId.trim();
  }

  return {
    data: {
      rating: parsedRating,
      comment: trimmedComment,
      productId: normalizedProductId,
    },
  };
}

function handleRouteError(res, error, fallbackMessage) {
  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return res.status(400).json({ message: error.message });
  }
  console.error(`${fallbackMessage}:`, error.message);
  return res.status(500).json({ message: fallbackMessage });
}

router.get('/', async (req, res) => {
  try {
    const filter = {};
    const rawProductId = req.query.productId;

    if (rawProductId !== undefined && rawProductId !== '') {
      if (
        typeof rawProductId !== 'string' ||
        !mongoose.Types.ObjectId.isValid(rawProductId.trim())
      ) {
        return res.status(400).json({ message: 'Invalid productId query parameter' });
      }
      filter.productId = rawProductId.trim();
    }

    const reviews = await Review.find(filter)
      .populate('userId', 'email role')
      .sort({ createdAt: -1 });

    return res.json(reviews);
  } catch (error) {
    return handleRouteError(res, error, 'Failed to fetch reviews');
  }
});

router.post('/', authMiddleware, async (req, res) => {
  const { error: validationError, data } = validateReviewPayload(req.body);
  if (validationError) {
    return res.status(400).json({ message: validationError });
  }

  if (!req.user?.userId || !mongoose.Types.ObjectId.isValid(req.user.userId)) {
    return res.status(401).json({ message: 'Invalid authenticated user' });
  }

  try {
    const review = await Review.create({
      userId: req.user.userId,
      productId: data.productId,
      rating: data.rating,
      comment: data.comment,
    });

    await review.populate('userId', 'email role');

    return res.status(201).json(review);
  } catch (error) {
    return handleRouteError(res, error, 'Failed to create review');
  }
});

router.delete('/:id', authMiddleware, async (req, res) => {
  const id = req.params.id?.trim();
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid review ID' });
  }

  try {
    const review = await Review.findById(id);
    if (!review) {
      return res.status(404).json({ message: 'Review not found' });
    }

    const isOwner = review.userId.toString() === String(req.user?.userId || '');
    const isAdmin = req.user?.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        message: 'You are not allowed to delete another user review',
      });
    }

    await review.deleteOne();
    return res.json({ message: 'Review deleted successfully', _id: review._id });
  } catch (error) {
    return handleRouteError(res, error, 'Failed to delete review');
  }
});

export default router;
