import mongoose from 'mongoose';

const blogSectionSchema = new mongoose.Schema(
  {
    heading: {
      type: String,
      required: true,
      trim: true,
    },
    paragraphs: {
      type: [String],
      default: [],
    },
    bullets: {
      type: [String],
      default: [],
    },
  },
  { _id: false }
);

const blogPostSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    featured: {
      type: Boolean,
      default: false,
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    excerpt: {
      type: String,
      required: true,
      trim: true,
    },
    readTime: {
      type: String,
      required: true,
      trim: true,
    },
    date: {
      type: String,
      required: true,
      trim: true,
    },
    author: {
      type: String,
      required: true,
      trim: true,
    },
    coverImage: {
      type: String,
      required: true,
      trim: true,
    },
    inlineImage: {
      type: String,
      default: '',
      trim: true,
    },
    inlineCaption: {
      type: String,
      default: '',
      trim: true,
    },
    order: {
      type: Number,
      default: 0,
    },
    sections: {
      type: [blogSectionSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    collection: 'Blogs',
  }
);

const BlogPost = mongoose.model('BlogPost', blogPostSchema);

export default BlogPost;
