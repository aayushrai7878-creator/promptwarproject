const express = require("express");
const Cluster = require("../models/Cluster");
const Complaint = require("../models/Complaint");
const Action = require("../models/Action");
const { requireAuth } = require("../middleware/auth");
const { syncClustersFromML } = require("../services/clusterSync");

const router = express.Router();

router.get("/", requireAuth, async (req, res) => {
  try {
    const [clusters, actions] = await Promise.all([
      Cluster.find({}).sort({ complaintCount: -1 }).lean(),
      Action.find({}).sort({ actionDate: -1 }).lean(),
    ]);

    const latestActionByCluster = new Map();
    for (const act of actions) {
      if (!latestActionByCluster.has(act.clusterId)) {
        latestActionByCluster.set(act.clusterId, act);
      }
    }

    const sampleIds = clusters.flatMap((c) => (c.memberIds || []).slice(0, 5));
    const sampleDocs = sampleIds.length
      ? await Complaint.find({ complaintId: { $in: sampleIds } })
          .select("complaintId text language department ward createdAt status reopenCount")
          .lean()
      : [];
    const byId = new Map(sampleDocs.map((d) => [d.complaintId, d]));

    const enriched = clusters.map((c) => ({
      ...c,
      aiLabel: c.aiLabel || "AI suggestion, officer decides",
      latestAction: latestActionByCluster.get(c.clusterId) || null,
      sampleComplaints: (c.memberIds || [])
        .slice(0, 5)
        .map((id) => byId.get(id))
        .filter(Boolean),
    }));

    return res.json({ clusters: enriched, totalClusters: enriched.length });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get("/:clusterId", requireAuth, async (req, res) => {
  try {
    const cluster = await Cluster.findOne({ clusterId: req.params.clusterId }).lean();
    if (!cluster) {
      return res.status(404).json({ error: "Cluster not found" });
    }

    const [complaints, actions] = await Promise.all([
      Complaint.find({ complaintId: { $in: cluster.memberIds || [] } })
        .sort({ createdAt: -1 })
        .lean(),
      Action.find({ clusterId: cluster.clusterId }).sort({ actionDate: -1 }).lean(),
    ]);

    return res.json({
      cluster: {
        ...cluster,
        aiLabel: cluster.aiLabel || "AI suggestion, officer decides",
      },
      complaints,
      actions,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post("/recompute", requireAuth, async (req, res) => {
  try {
    const result = await syncClustersFromML();
    return res.json(result);
  } catch (err) {
    return res.status(502).json({ error: `ML service unavailable: ${err.message}` });
  }
});

module.exports = router;
