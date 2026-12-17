import mongoose from 'mongoose';

export const SCORE_FIELDS = [
  'cpu',
  'gpu',
  'camera',
  'display',
  'battery',
  'performance',
  'build_quality',
  'software',
];

const scoreFieldDefinition = {
  type: Number,
  required: true,
  min: 0,
  max: 10,
};

const scoresSchemaDefinition = Object.fromEntries(
  SCORE_FIELDS.map((field) => [field, scoreFieldDefinition])
);

const scoresSchema = new mongoose.Schema(scoresSchemaDefinition, {
  _id: false,
});

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    specs: {
      type: String,
      required: true,
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    condition: {
      type: String,
      required: true,
      trim: true,
    },
    image: {
      type: String,
      required: true,
      trim: true,
    },
    scores: {
      type: scoresSchema,
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'Products',
  }
);

const Product = mongoose.model('Product', productSchema);

export default Product;
