const mongoose = require("mongoose");

const clusterSchema = new mongoose.Schema(
  {
    clusterId: { type: String, required: true, unique: true, index: true },
    ward: { type: String, required: true, index: true },
    district: { type: String, default: "" },
    category: { type: String, default: "" },
    memberIds: { type: [String], default: [] },
    complaintCount: { type: Number, default: 0 },
    timeWindow: {
      start: { type: Date },
      end: { type: Date },
    },
    keywords: { type: [String], default: [] },
    summary: { type: String, default: "" },
    aiLabel: { type: String, default: "AI suggestion, officer decides" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Cluster", clusterSchema);
