const mongoose = require("mongoose");

const complaintSchema = new mongoose.Schema(
  {
    complaintId: { type: String, required: true, unique: true, index: true },
    text: { type: String, required: true },
    language: { type: String, enum: ["hi", "en", "hinglish"], default: "en" },
    category: { type: String, required: true, index: true },
    rawCategory: { type: String },
    department: { type: String, required: true },
    ward: { type: String, required: true, index: true },
    district: { type: String, required: true },
    createdAt: { type: Date, required: true, index: true },
    status: {
      type: String,
      enum: ["open", "in_progress", "closed", "reopened"],
      default: "open",
      index: true,
    },
    reopenCount: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: false, updatedAt: true } }
);

complaintSchema.index({ ward: 1, category: 1, createdAt: -1 });

module.exports = mongoose.model("Complaint", complaintSchema);
