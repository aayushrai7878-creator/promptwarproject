const express = require("express");
const Action = require("../models/Action");
const Cluster = require("../models/Cluster");
const Complaint = require("../models/Complaint");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.get("/", requireAuth, async (req, res) => {
  try {
    const actions = await Action.find({}).sort({ actionDate: -1 }).lean();
    const clusterIds = [...new Set(actions.map((a) => a.clusterId))];
    const clusters = await Cluster.find({ clusterId: { $in: clusterIds } }).lean();
    const clusterMap = new Map(clusters.map((c) => [c.clusterId, c]));

    // Dynamically refresh afterCount from complaints created after the logged actionDate.
    const enriched = await Promise.all(
      actions.map(async (act) => {
        const cluster = clusterMap.get(act.clusterId);
        let afterCount = act.afterCount || 0;
        if (cluster) {
          afterCount = await Complaint.countDocuments({
            ward: cluster.ward,
            category: cluster.category,
            createdAt: { $gt: act.actionDate },
          });
        }
        return {
          ...act,
          afterCount,
          cluster: cluster
            ? {
                ward: cluster.ward,
                category: cluster.category,
                summary: cluster.summary,
                complaintCount: cluster.complaintCount,
              }
            : null,
        };
      })
    );

    return res.json({ actions: enriched });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post("/", requireAuth, async (req, res) => {
  try {
    const { clusterId, decision, fixTaken } = req.body || {};
    if (!clusterId || !["accept", "reject"].includes(decision)) {
      return res
        .status(400)
        .json({ error: "clusterId and decision ('accept' or 'reject') are required" });
    }

    const cluster = await Cluster.findOne({ clusterId }).lean();
    if (!cluster) {
      return res.status(404).json({ error: "Cluster not found" });
    }

    const actionDate = new Date();
    const windowStart = new Date(actionDate.getTime() - 14 * 24 * 60 * 60 * 1000);

    const beforeCount = await Complaint.countDocuments({
      ward: cluster.ward,
      category: cluster.category,
      createdAt: { $gte: windowStart, $lte: actionDate },
    });

    const action = await Action.create({
      clusterId,
      decision,
      fixTaken: String(fixTaken || "").trim(),
      officerUsername: req.user?.username || "officer",
      actionDate,
      beforeCount: beforeCount || cluster.complaintCount,
      afterCount: 0,
    });

    return res.status(201).json({ action });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
