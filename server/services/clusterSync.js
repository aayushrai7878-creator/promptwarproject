const Complaint = require("../models/Complaint");
const Cluster = require("../models/Cluster");
const { clusterComplaints, summarizeCluster } = require("./mlClient");

async function syncClustersFromML() {
  const complaints = await Complaint.find({})
    .select("complaintId text ward district category createdAt")
    .sort({ createdAt: -1 })
    .lean();

  if (!complaints.length) {
    return { mlSynced: true, clustersCreated: 0 };
  }

  const byId = new Map(complaints.map((c) => [c.complaintId, c]));
  const rawClusters = await clusterComplaints(complaints);

  const docs = [];
  for (const rc of rawClusters) {
    const members = (rc.member_ids || []).map((id) => byId.get(id)).filter(Boolean);
    if (!members.length) continue;

    const dates = members
      .map((m) => new Date(m.createdAt).getTime())
      .filter((t) => !Number.isNaN(t));
    const start = dates.length ? new Date(Math.min(...dates)) : new Date();
    const end = dates.length ? new Date(Math.max(...dates)) : new Date();

    const category = rc.category || members[0].category || "other";
    const district = rc.district || members[0].district || "";
    const keywords = Array.isArray(rc.keywords) ? rc.keywords : [];
    const sampleTexts = members.slice(0, 6).map((m) => m.text);

    let summary = rc.summary || "";
    if (!summary) {
      summary = await summarizeCluster({
        ward: rc.ward,
        category,
        keywords,
        sampleTexts,
      });
    }

    docs.push({
      clusterId: rc.cluster_id,
      ward: rc.ward,
      district,
      category,
      memberIds: members.map((m) => m.complaintId),
      complaintCount: members.length,
      timeWindow: { start, end },
      keywords,
      summary,
      aiLabel: "AI suggestion, officer decides",
    });
  }

  await Cluster.deleteMany({});
  if (docs.length) {
    await Cluster.insertMany(docs);
  }

  return { mlSynced: true, clustersCreated: docs.length };
}

module.exports = { syncClustersFromML };
