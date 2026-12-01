const express = require("express");
const Complaint = require("../models/Complaint");
const { requireAuth } = require("../middleware/auth");
const { computeRepeatFlags, computeSpikeAlerts } = require("../utils/analytics");

const router = express.Router();

router.get("/repeat-flags", requireAuth, async (req, res) => {
  try {
    const complaints = await Complaint.find(
      {},
      { ward: 1, district: 1, category: 1, status: 1, reopenCount: 1, createdAt: 1 }
    ).lean();

    const flags = computeRepeatFlags(complaints);
    return res.json({ flags, totalFlags: flags.length });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get("/spike-alerts", requireAuth, async (req, res) => {
  try {
    const complaints = await Complaint.find(
      {},
      { ward: 1, district: 1, category: 1, createdAt: 1 }
    ).lean();

    const result = computeSpikeAlerts(complaints);
    return res.json({ ...result, totalAlerts: result.alerts.length });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
