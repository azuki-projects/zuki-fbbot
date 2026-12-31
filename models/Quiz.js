import mongoose from 'mongoose';

const quizSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true },
    normalizedQuestion: { type: String, required: true, unique: true, index: true },
    choices: {
      type: [String],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length === 4,
        message: 'Choices must contain strictly 4 items (A, B, C, D).',
      },
    },
    answerIndex: { type: Number, required: true, min: 0, max: 3 },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard', 'extreme'],
      required: true,
      index: true,
    },
    category: { type: String, required: true, trim: true },
    type: { type: String, enum: ['multiple'], default: 'multiple' },
  },
  { timestamps: true }
);

export default mongoose.models.Quiz || mongoose.model('Quiz', quizSchema);
