const express = require("express");
const multer = require("multer");
const { parse } = require("csv-parse/sync");
const Complaint = require("../models/Complaint");
const { requireAuth } = require("../middleware/auth");
const { redactPII, detectLanguage } = require("../utils/pii");
const { normalizeCategory } = require("../utils/taxonomy");
const { syncClustersFromML } = require("../services/clusterSync");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

router.post("/upload", requireAuth, upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "CSV file is required (field name: file)" });
    }

    const csvText = req.file.buffer.toString("utf-8").replace(/^\uFEFF/, "");
    const records = parse(csvText, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });

    if (!records.length) {
      return res.status(400).json({ error: "CSV file contains no rows" });
    }

    let redactedCount = 0;
    const ops = [];

    for (let i = 0; i < records.length; i += 1) {
      const row = records[i];
      const rawText = String(row.text || "");
      const cleanedText = redactPII(rawText);
      if (cleanedText !== rawText.trim()) {
        redactedCount += 1;
      }

      const complaintId = String(row.id || `CMP-UP-${Date.now()}-${i}`).trim();
      const rawCategory = String(row.category || "").trim();
      const department = String(row.department || "General").trim();
      const ward = String(row.ward || "Unknown Ward").trim();
      const district = String(row.district || "Unknown District").trim();
      const createdAt = row.created_at ? new Date(row.created_at) : new Date();
      const status = ["open", "in_progress", "closed", "reopened"].includes(row.status)
        ? row.status
        : "open";
      const reopenCount = Number.parseInt(row.reopen_count || "0", 10) || 0;

      ops.push({
        updateOne: {
          filter: { complaintId },
          update: {
            $set: {
              complaintId,
              text: cleanedText,
              language: detectLanguage(cleanedText),
              category: normalizeCategory(rawCategory, department),
              rawCategory,
              department,
              ward,
              district,
              createdAt: Number.isNaN(createdAt.getTime()) ? new Date() : createdAt,
              status,
              reopenCount,
            },
          },
          upsert: true,
        },
      });
    }

    const bulkResult = await Complaint.bulkWrite(ops, { ordered: false });

    let mlResult = { mlSynced: false, clustersCreated: 0 };
    try {
      mlResult = await syncClustersFromML();
    } catch (mlErr) {
      mlResult = { mlSynced: false, clustersCreated: 0, mlWarning: mlErr.message };
    }

    return res.json({
      message: "Complaints ingested successfully",
      processed: records.length,
      inserted: bulkResult.upsertedCount || 0,
      updated: bulkResult.modifiedCount || 0,
      piiRedactedRows: redactedCount,
      ...mlResult,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get("/", requireAuth, async (req, res) => {
  try {
    const { ward, category, status, from, to, search } = req.query;
    const limit = Math.min(200, Math.max(1, Number.parseInt(req.query.limit || "50", 10)));
    const page = Math.max(1, Number.parseInt(req.query.page || "1", 10));

    const filter = {};
    if (ward) filter.ward = ward;
    if (category) filter.category = category;
    if (status) filter.status = status;
    if (search) filter.text = { $regex: String(search), $options: "i" };
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(from);
      if (to) filter.createdAt.$lte = new Date(to);
    }

    const [total, complaints, allMeta] = await Promise.all([
      Complaint.countDocuments(filter),
      Complaint.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Complaint.find({}, { category: 1, ward: 1, district: 1, status: 1, reopenCount: 1 }).lean(),
    ]);

    const categoryCounts = {};
    const wardCounts = {};
    let repeatCount = 0;

    for (const item of allMeta) {
      categoryCounts[item.category] = (categoryCounts[item.category] || 0) + 1;
      if (!wardCounts[item.ward]) {
        wardCounts[item.ward] = { ward: item.ward, district: item.district, count: 0 };
      }
      wardCounts[item.ward].count += 1;
      if (item.status === "reopened" || (item.reopenCount || 0) > 0) {
        repeatCount += 1;
      }
    }

    const totalAll = allMeta.length;
    const repeatRate = totalAll ? Number(((repeatCount / totalAll) * 100).toFixed(1)) : 0;

    return res.json({
      total,
      page,
      limit,
      complaints,
      summary: {
        totalComplaints: totalAll,
        repeatRate,
        categoryCounts: Object.entries(categoryCounts)
          .map(([name, count]) => ({ category: name, count }))
          .sort((a, b) => b.count - a.count),
        wardCounts: Object.values(wardCounts).sort((a, b) => b.count - a.count),
      },
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
