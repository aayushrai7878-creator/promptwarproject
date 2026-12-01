import axios from "axios";

const STATIC_MODE =
  import.meta.env.VITE_STATIC_MODE === "true" ||
  (!import.meta.env.DEV && !import.meta.env.VITE_API_URL);

const baseURL = import.meta.env.VITE_API_URL || "/api";
const api = axios.create({ baseURL });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("gi_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !STATIC_MODE) {
      localStorage.removeItem("gi_token");
      localStorage.removeItem("gi_user");
      window.dispatchEvent(new Event("gi:unauthorized"));
    }
    return Promise.reject(error);
  }
);

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PHONE_REGEX =
  /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,4}\)?[\s.-]?\d{3}[\s.-]?\d{4}|\b\d{10,12}\b|\b0\d{2,4}[\s.-]\d{6,8}\b)/g;

let staticCache = null;

async function getStaticData() {
  if (staticCache) return staticCache;
  const override = localStorage.getItem("fixtrace_static_override");
  if (override) {
    staticCache = JSON.parse(override);
    return staticCache;
  }
  const resp = await fetch("/static-data.json");
  if (!resp.ok) throw new Error("Failed to load static-data.json");
  staticCache = await resp.json();
  return staticCache;
}

function getStaticActions() {
  try {
    return JSON.parse(localStorage.getItem("fixtrace_static_actions") || "[]");
  } catch {
    return [];
  }
}

function saveStaticActions(list) {
  localStorage.setItem("fixtrace_static_actions", JSON.stringify(list));
}

function parseCsvLine(line) {
  const cells = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

export async function loginOfficer(username, password) {
  if (STATIC_MODE) {
    if (username.trim() === "officer" && password === "password123") {
      return {
        token: "static-demo-token",
        user: { username: "officer", name: "Demo District Officer", role: "officer" },
      };
    }
    const err = new Error("Invalid credentials");
    err.response = { data: { error: "Invalid credentials (use officer / password123)" } };
    throw err;
  }
  const { data } = await api.post("/auth/login", { username, password });
  return data;
}

export async function uploadComplaintsCsv(file) {
  if (STATIC_MODE) {
    const raw = (await file.text()).replace(/^\uFEFF/, "");
    const lines = raw.split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) {
      throw new Error("CSV file contains no rows");
    }
    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
    const idx = (name) => headers.indexOf(name);
    let piiRedactedRows = 0;
    const categoryMap = {};
    const wardMap = {};
    let repeatCount = 0;

    for (let i = 1; i < lines.length; i += 1) {
      const cols = parseCsvLine(lines[i]);
      const text = cols[idx("text")] || "";
      const cleaned = text.replace(EMAIL_REGEX, "[REDACTED_EMAIL]").replace(PHONE_REGEX, "[REDACTED_PHONE]");
      if (cleaned !== text) piiRedactedRows += 1;
      const cat = (cols[idx("category")] || "other").toLowerCase();
      const ward = cols[idx("ward")] || "Unknown Ward";
      const district = cols[idx("district")] || "";
      const status = cols[idx("status")] || "open";
      const reopens = Number.parseInt(cols[idx("reopen_count")] || "0", 10) || 0;
      categoryMap[cat] = (categoryMap[cat] || 0) + 1;
      if (!wardMap[ward]) wardMap[ward] = { ward, district, count: 0 };
      wardMap[ward].count += 1;
      if (status === "reopened" || reopens > 0) repeatCount += 1;
    }

    const base = await getStaticData();
    const total = lines.length - 1;
    const updated = {
      ...base,
      summary: {
        totalComplaints: total,
        repeatRate: total ? Number(((repeatCount / total) * 100).toFixed(1)) : 0,
        categoryCounts: Object.entries(categoryMap)
          .map(([category, count]) => ({ category, count }))
          .sort((a, b) => b.count - a.count),
        wardCounts: Object.values(wardMap).sort((a, b) => b.count - a.count),
      },
    };
    staticCache = updated;
    localStorage.setItem("fixtrace_static_override", JSON.stringify(updated));
    return {
      processed: total,
      piiRedactedRows,
      mlSynced: true,
      clustersCreated: updated.clusters.length,
    };
  }
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await api.post("/complaints/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function fetchComplaintsSummary() {
  if (STATIC_MODE) {
    const data = await getStaticData();
    return data.summary;
  }
  const { data } = await api.get("/complaints?limit=1");
  return data.summary;
}

export async function fetchRepeatFlags() {
  if (STATIC_MODE) {
    const data = await getStaticData();
    return data.repeatFlags || [];
  }
  const { data } = await api.get("/repeat-flags");
  return data.flags || [];
}

export async function fetchSpikeAlerts() {
  if (STATIC_MODE) {
    const data = await getStaticData();
    return data.spikeAlerts || [];
  }
  const { data } = await api.get("/spike-alerts");
  return data.alerts || [];
}

export async function fetchClusters() {
  if (STATIC_MODE) {
    const data = await getStaticData();
    return data.clusters || [];
  }
  const { data } = await api.get("/clusters");
  return data.clusters || [];
}

export async function fetchClusterDetail(clusterId) {
  if (STATIC_MODE) {
    const data = await getStaticData();
    return data.clusterDetails?.[clusterId] || { cluster: null, complaints: [] };
  }
  const { data } = await api.get(`/clusters/${encodeURIComponent(clusterId)}`);
  return data;
}

export async function recomputeClusters() {
  if (STATIC_MODE) {
    const data = await getStaticData();
    return { mlSynced: true, clustersCreated: (data.clusters || []).length };
  }
  const { data } = await api.post("/clusters/recompute");
  return data;
}

export async function fetchActions() {
  if (STATIC_MODE) {
    return getStaticActions();
  }
  const { data } = await api.get("/actions");
  return data.actions || [];
}

export async function submitClusterAction({ clusterId, decision, fixTaken }) {
  if (STATIC_MODE) {
    const data = await getStaticData();
    const cluster = (data.clusters || []).find((c) => c.clusterId === clusterId);
    const nextAction = {
      _id: `${clusterId}-${Date.now()}`,
      clusterId,
      decision,
      fixTaken: String(fixTaken || "").trim(),
      officerUsername: "officer",
      actionDate: new Date().toISOString(),
      beforeCount: cluster?.complaintCount || 0,
      afterCount: 0,
      cluster: cluster
        ? {
            ward: cluster.ward,
            category: cluster.category,
            summary: cluster.summary,
            complaintCount: cluster.complaintCount,
          }
        : null,
    };
    const existing = getStaticActions();
    saveStaticActions([nextAction, ...existing]);
    return nextAction;
  }
  const { data } = await api.post("/actions", { clusterId, decision, fixTaken });
  return data.action;
}
