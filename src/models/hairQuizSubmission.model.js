const mongoose = require('mongoose');

const hairQuizSubmissionSchema = new mongoose.Schema(
  {
    email: { type: String, trim: true, lowercase: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    status: { type: String },
    analysis: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true },
);

module.exports = mongoose.model('HairQuizSubmission', hairQuizSubmissionSchema);