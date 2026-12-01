import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  fetchActions,
  fetchClusters,
  submitClusterAction,
} from "../api/client";

export default function ActionLogPage() {
  const [clusters, setClusters] = useState([]);
  const [actions, setActions] = useState([]);
  const [fixInputs, setFixInputs] = useState({});
  const [savingId, setSavingId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadAll() {
    setLoading(true);
    setError("");
    try {
      const [clusterList, actionList] = await Promise.all([
        fetchClusters(),
        fetchActions(),
      ]);
      setClusters(clusterList);
      setActions(actionList);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load action log.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleDecision(clusterId, decision) {
    setSavingId(clusterId);
    setError("");
    try {
      await submitClusterAction({
        clusterId,
        decision,
        fixTaken: fixInputs[clusterId] || "",
      });
      setFixInputs((prev) => ({ ...prev, [clusterId]: "" }));
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to log officer action.");
    } finally {
      setSavingId("");
    }
  }

  const latestByCluster = new Map();
  for (const act of actions) {
    if (!latestByCluster.has(act.clusterId)) {
      latestByCluster.set(act.clusterId, act);
    }
  }

  const chartData = actions.slice(0, 8).map((act) => ({
    name: act.cluster?.ward || act.clusterId,
    before: act.beforeCount,
    after: act.afterCount,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Action Log</h1>
        <p className="text-sm text-gray-600 mt-1">
          Officers review each AI suggestion, record the fix taken, and track before/after complaint counts.
        </p>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {loading && <p className="text-sm text-gray-500">Loading action log...</p>}

      {!loading && !clusters.length && (
        <p className="text-sm text-gray-500">
          No clusters available yet. Upload complaints.csv first.
        </p>
      )}

      {!loading && chartData.length > 0 && (
        <div className="border border-gray-200 rounded bg-white p-5">
          <h2 className="text-base font-semibold text-gray-900 mb-3">
            Before vs After Logged Fixes
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="name" tick={{ fontSize: 14, fill: "#4b5563" }} />
                <YAxis tick={{ fontSize: 14, fill: "#4b5563" }} />
                <Tooltip
                  contentStyle={{
                    boxShadow: "none",
                    border: "1px solid #e5e7eb",
                    borderRadius: "4px",
                    fontSize: "14px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "14px" }} />
                <Bar dataKey="before" name="Before Fix" fill="#9ca3af" radius={[2, 2, 0, 0]} />
                <Bar dataKey="after" name="After Fix" fill="#2563eb" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {!loading && clusters.length > 0 && (
        <div className="space-y-4">
          {clusters.map((cluster) => {
            const latest = latestByCluster.get(cluster.clusterId);
            const busy = savingId === cluster.clusterId;
            return (
              <div
                key={cluster.clusterId}
                className="border border-gray-200 rounded bg-white p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-gray-900">
                      {cluster.ward} —{" "}
                      <span className="capitalize">{cluster.category}</span>
                    </h2>
                    <p className="text-sm text-gray-500">
                      {cluster.clusterId} · {cluster.complaintCount} complaints
                    </p>
                  </div>
                  <span className="text-sm px-2.5 py-1 border border-blue-200 bg-blue-50 text-blue-600 rounded">
                    {cluster.aiLabel || "AI suggestion, officer decides"}
                  </span>
                </div>

                <p className="text-sm text-gray-800">{cluster.summary}</p>

                {latest && (
                  <div className="border border-gray-200 rounded bg-white px-4 py-3 text-sm text-gray-700 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="font-medium capitalize text-gray-900">
                        Decision: {latest.decision}
                      </span>
                      {latest.fixTaken ? ` · Fix: ${latest.fixTaken}` : ""}
                    </div>
                    <div className="font-medium text-blue-600">
                      Before: {latest.beforeCount} · After: {latest.afterCount}
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={fixInputs[cluster.clusterId] || ""}
                    onChange={(e) =>
                      setFixInputs((prev) => ({
                        ...prev,
                        [cluster.clusterId]: e.target.value,
                      }))
                    }
                    placeholder="Enter fix taken (e.g. Repaired main valve in Ward 14)"
                    className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:border-blue-600"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDecision(cluster.clusterId, "accept")}
                      className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded hover:bg-blue-700 disabled:opacity-60"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDecision(cluster.clusterId, "reject")}
                      className="px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 bg-white rounded hover:bg-gray-50 disabled:opacity-60"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
