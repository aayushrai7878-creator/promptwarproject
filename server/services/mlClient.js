const axios = require("axios");

function getMlBaseUrl() {
  return (process.env.ML_SERVICE_URL || "http://localhost:8000").replace(/\/$/, "");
}

async function clusterComplaints(complaints) {
  const payload = {
    complaints: complaints.map((c) => ({
      id: c.complaintId,
      text: c.text,
      ward: c.ward,
      district: c.district,
      category: c.category,
      created_at: new Date(c.createdAt).toISOString(),
    })),
  };

  const { data } = await axios.post(`${getMlBaseUrl()}/cluster`, payload, {
    timeout: 180000,
  });
  return data.clusters || [];
}

async function summarizeCluster({ ward, category, keywords, sampleTexts }) {
  const { data } = await axios.post(
    `${getMlBaseUrl()}/summarize`,
    {
      ward,
      category,
      keywords,
      complaints: sampleTexts,
    },
    { timeout: 30000 }
  );
  return data.summary || "";
}

module.exports = { clusterComplaints, summarizeCluster };
