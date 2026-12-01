const mongoose = require("mongoose");

const actionSchema = new mongoose.Schema(
  {
    clusterId: { type: String, required: true, index: true },
    decision: { type: String, enum: ["accept", "reject"], required: true },
    fixTaken: { type: String, default: "" },
    officerUsername: { type: String, default: "officer" },
    actionDate: { type: Date, default: Date.now },
    beforeCount: { type: Number, default: 0 },
    afterCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Action", actionSchema);
