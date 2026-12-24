import { Router } from 'express';
import BlogPost from '../models/BlogPost.js';
import { BLOG_CATEGORIES } from '../data/seedBlogs.js';
import authMiddleware from '../middleware/auth.js';

const router = Router();

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

router.get('/', authMiddleware, async (req, res) => {
  try {
    const rawCategory =
      typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const rawSearch =
      typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const parsedPage = Math.max(1, parseInt(req.query.page, 10) || 1);
    const rawLimit = parseInt(req.query.limit, 10);
    const hasLimit = Number.isFinite(rawLimit) && rawLimit > 0;
    const limit = hasLimit ? Math.min(rawLimit, 50) : 0;

    const filter = {};

    if (rawCategory && rawCategory !== 'ყველა') {
      filter.category = rawCategory;
    }

    if (rawSearch) {
      const regex = new RegExp(escapeRegex(rawSearch), 'i');
      filter.$or = [
        { title: regex },
        { excerpt: regex },
        { category: regex },
        { author: regex },
      ];
    }

    const postsQuery = BlogPost.find(filter).sort({ order: 1, createdAt: -1 });
    if (hasLimit) {
      postsQuery.skip((parsedPage - 1) * limit).limit(limit);
    }

    const [posts, total, featuredDoc, distinctCategories] = await Promise.all([
      postsQuery,
      BlogPost.countDocuments(filter),
      BlogPost.findOne({ featured: true }).sort({ order: 1, createdAt: -1 }),
      BlogPost.distinct('category'),
    ]);

    const orderedCategories = BLOG_CATEGORIES.filter(
      (cat) => cat === 'ყველა' || distinctCategories.includes(cat)
    );
    for (const cat of distinctCategories) {
      if (cat && !orderedCategories.includes(cat)) {
        orderedCategories.push(cat);
      }
    }

    return res.json({
      posts,
      featuredPost: featuredDoc || null,
      categories: orderedCategories,
      total,
      page: parsedPage,
      hasMore: hasLimit ? parsedPage * limit < total : false,
    });
  } catch (error) {
    console.error('Failed to fetch blog posts:', error.message);
    return res.status(500).json({ message: 'Failed to fetch blog posts' });
  }
});

router.get('/:slug', authMiddleware, async (req, res) => {
  const slug = req.params.slug?.trim();
  if (!slug) {
    return res.status(400).json({ message: 'Blog post slug is required' });
  }

  try {
    const post = await BlogPost.findOne({ slug });
    if (!post) {
      return res.status(404).json({ message: 'Blog post not found' });
    }

    const otherPosts = await BlogPost.find({ _id: { $ne: post._id } }).sort({
      order: 1,
      createdAt: -1,
    });

    const relatedPosts = otherPosts
      .sort((a, b) => {
        if (a.category === post.category && b.category !== post.category) {
          return -1;
        }
        if (b.category === post.category && a.category !== post.category) {
          return 1;
        }
        return 0;
      })
      .slice(0, 3);

    return res.json({
      post,
      relatedPosts,
    });
  } catch (error) {
    console.error('Failed to fetch blog post:', error.message);
    return res.status(500).json({ message: 'Failed to fetch blog post' });
  }
});

export default router;
