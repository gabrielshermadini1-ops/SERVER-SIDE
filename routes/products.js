import { Router } from 'express';
import mongoose from 'mongoose';
import Product, { SCORE_FIELDS } from '../models/Product.js';
import authMiddleware, { adminMiddleware } from '../middleware/auth.js';

function buildIdFilter(id) {
  const candidates = [id];
  if (mongoose.Types.ObjectId.isValid(id)) {
    candidates.push(new mongoose.Types.ObjectId(id));
  }
  return { _id: { $in: candidates } };
}

const router = Router();
const ALLOWED_FIELDS = [
  'name',
  'description',
  'specs',
  'price',
  'condition',
  'image',
];

function validateAndPickScores(rawScores) {
  if (!rawScores || typeof rawScores !== 'object' || Array.isArray(rawScores)) {
    return { error: 'scores object with all 8 score fields is required' };
  }

  const sanitized = {};
  for (const field of SCORE_FIELDS) {
    const rawValue = rawScores[field];
    if (
      rawValue === undefined ||
      rawValue === null ||
      rawValue === '' ||
      typeof rawValue === 'boolean'
    ) {
      return { error: `scores.${field} is required and cannot be empty` };
    }

    const num = Number(rawValue);
    if (!Number.isFinite(num) || num < 0 || num > 10) {
      return { error: `scores.${field} must be a number between 0 and 10` };
    }

    sanitized[field] = num;
  }

  return { scores: sanitized };
}

function pickProductFields(body) {
  const data = {};
  if (!body || typeof body !== 'object') return { data };

  for (const field of ALLOWED_FIELDS) {
    if (body[field] !== undefined) {
      data[field] = body[field];
    }
  }

  if (body.scores !== undefined) {
    const { error, scores } = validateAndPickScores(body.scores);
    if (error) {
      return { error };
    }
    data.scores = scores;
  }

  return { data };
}

function handleRouteError(res, error, fallbackMessage) {
  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return res.status(400).json({ message: error.message });
  }
  console.error(`${fallbackMessage}:`, error.message);
  return res.status(500).json({ message: fallbackMessage });
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

router.get('/', async (req, res) => {
  try {
    const rawSearch =
      typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const filter = rawSearch
      ? { name: new RegExp(escapeRegex(rawSearch), 'i') }
      : {};

    const products = await Product.find(filter);
    res.json(products);
  } catch (error) {
    handleRouteError(res, error, 'Failed to fetch products');
  }
});

router.get('/:id', authMiddleware, async (req, res) => {
  const id = req.params.id?.trim();
  if (!id) {
    return res.status(400).json({ message: 'Invalid product ID' });
  }

  try {
    const product = await Product.collection.findOne(buildIdFilter(id));
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    return res.json(product);
  } catch (error) {
    return handleRouteError(res, error, 'Failed to fetch product');
  }
});

router.post('/', authMiddleware, adminMiddleware, async (req, res) => {
  const { error: fieldsError, data } = pickProductFields(req.body);
  if (fieldsError) {
    return res.status(400).json({ message: fieldsError });
  }

  if (!data.scores) {
    return res.status(400).json({ message: 'scores object with all 8 score fields is required' });
  }

  try {
    const product = await Product.create(data);
    res.status(201).json(product);
  } catch (error) {
    handleRouteError(res, error, 'Failed to create product');
  }
});

router.put('/:id', authMiddleware, adminMiddleware, async (req, res) => {
  const id = req.params.id?.trim();
  if (!id) {
    return res.status(400).json({ message: 'Invalid product ID' });
  }

  const { error: fieldsError, data: updates } = pickProductFields(req.body);
  if (fieldsError) {
    return res.status(400).json({ message: fieldsError });
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ message: 'No valid product fields provided' });
  }

  try {
    let updatedProduct = mongoose.Types.ObjectId.isValid(id)
      ? await Product.findByIdAndUpdate(id, updates, {
          returnDocument: 'after',
          runValidators: true,
        })
      : null;

    if (!updatedProduct) {
      updatedProduct = await Product.collection.findOneAndUpdate(
        { _id: id },
        { $set: updates },
        { returnDocument: 'after' }
      );
    }

    if (!updatedProduct) {
      return res.status(404).json({ message: 'Product not found' });
    }

    res.json(updatedProduct);
  } catch (error) {
    handleRouteError(res, error, 'Failed to update product');
  }
});

router.delete('/:id', authMiddleware, adminMiddleware, async (req, res) => {
  const id = req.params.id?.trim();
  if (!id) {
    return res.status(400).json({ message: 'Invalid product ID' });
  }

  try {
    let deletedProduct = mongoose.Types.ObjectId.isValid(id)
      ? await Product.findByIdAndDelete(id)
      : null;

    if (!deletedProduct) {
      deletedProduct = await Product.collection.findOneAndDelete({ _id: id });
    }

    if (!deletedProduct) {
      return res.status(404).json({ message: 'Product not found' });
    }

    res.json({ message: 'Product deleted', product: deletedProduct });
  } catch (error) {
    handleRouteError(res, error, 'Failed to delete product');
  }
});

export default router;
