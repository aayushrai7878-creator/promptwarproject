import { useEffect, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  fetchComplaintsSummary,
  fetchSpikeAlerts,
  uploadComplaintsCsv,
} from "../api/client";
import WardMap from "../components/WardMap";

export default function DashboardPage() {
  const [summary, setSummary] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadNotice, setUploadNotice] = useState("");
  const fileInputRef = useRef(null);

  async function loadDashboard() {
    setLoading(true);
    setError("");
    try {
      const [summaryData, alertData] = await Promise.all([
        fetchComplaintsSummary(),
        fetchSpikeAlerts(),
      ]);
      setSummary(summaryData);
      setAlerts(alertData);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadNotice("");
    setError("");
    try {
      const result = await uploadComplaintsCsv(file);
      const mlMsg = result.mlSynced
        ? `Generated ${result.clustersCreated} clusters.`
        : "ML service offline; run Recompute on Clusters page once ML starts.";
      setUploadNotice(
        `Uploaded ${result.processed} rows (${result.piiRedactedRows} PII-redacted). ${mlMsg}`
      );
      await loadDashboard();
    } catch (err) {
      setError(err.response?.data?.error || "CSV upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-600 mt-1">
            Ward-level grievance patterns, category volume, and weekly spikes.
          </p>
        </div>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded hover:bg-blue-700 disabled:opacity-60"
          >
            {uploading ? "Uploading CSV..." : "Upload CSV"}
          </button>
        </div>
      </div>

      {uploadNotice && (
        <p className="text-sm text-blue-600 border border-blue-200 bg-blue-50 rounded px-4 py-2.5">
          {uploadNotice}
        </p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {loading && <p className="text-sm text-gray-500">Loading dashboard...</p>}

      {!loading && summary && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="border border-gray-200 rounded bg-white p-5">
              <p className="text-sm text-gray-600">Total complaints</p>
              <p className="text-2xl font-semibold text-gray-900 mt-2">
                {summary.totalComplaints}
              </p>
            </div>
            <div className="border border-gray-200 rounded bg-white p-5">
              <p className="text-sm text-gray-600">Repeat rate</p>
              <p className="text-2xl font-semibold text-gray-900 mt-2">
                {summary.repeatRate}%
              </p>
            </div>
            <div className="border border-gray-200 rounded bg-white p-5">
              <p className="text-sm text-gray-600">Active spike alerts</p>
              <p className="text-2xl font-semibold text-blue-600 mt-2">
                {alerts.length}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="border border-gray-200 rounded bg-white p-5">
              <h2 className="text-base font-semibold text-gray-900 mb-1">
                Ward Hotspot Map
              </h2>
              <p className="text-sm text-gray-500 mb-4">
                Ward-level aggregates only. Exact addresses are never stored.
              </p>
              <WardMap wardCounts={summary.wardCounts || []} />
            </div>

            <div className="border border-gray-200 rounded bg-white p-5">
              <h2 className="text-base font-semibold text-gray-900 mb-1">
                Top Categories
              </h2>
              <p className="text-sm text-gray-500 mb-4">
                Normalized across departmental schemes.
              </p>
              {summary.categoryCounts?.length ? (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={summary.categoryCounts}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis dataKey="category" tick={{ fontSize: 14, fill: "#4b5563" }} />
                      <YAxis tick={{ fontSize: 14, fill: "#4b5563" }} />
                      <Tooltip
                        contentStyle={{
                          boxShadow: "none",
                          border: "1px solid #e5e7eb",
                          borderRadius: "4px",
                          fontSize: "14px",
                        }}
                      />
                      <Bar dataKey="count" fill="#2563eb" radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-sm text-gray-500 py-12 text-center">
                  No category counts yet. Upload complaints.csv to begin.
                </p>
              )}
            </div>
          </div>

          <div className="border border-gray-200 rounded bg-white p-5">
            <h2 className="text-base font-semibold text-gray-900 mb-3">
              Spike Alerts (This Week vs Baseline)
            </h2>
            {!alerts.length ? (
              <p className="text-sm text-gray-500">
                No sudden weekly spikes detected.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-gray-200 text-sm text-gray-600">
                      <th className="py-2.5 pr-4 font-medium">Ward</th>
                      <th className="py-2.5 pr-4 font-medium">Category</th>
                      <th className="py-2.5 pr-4 font-medium">Last 7 Days</th>
                      <th className="py-2.5 pr-4 font-medium">Weekly Avg</th>
                      <th className="py-2.5 font-medium">Spike</th>
                    </tr>
                  </thead>
                  <tbody>
                    {alerts.slice(0, 6).map((alert) => (
                      <tr
                        key={`${alert.ward}-${alert.category}`}
                        className="border-b border-gray-100 text-sm text-gray-900"
                      >
                        <td className="py-2.5 pr-4">{alert.ward}</td>
                        <td className="py-2.5 pr-4 capitalize">{alert.category}</td>
                        <td className="py-2.5 pr-4 font-medium text-blue-600">
                          {alert.currentWeekCount}
                        </td>
                        <td className="py-2.5 pr-4 text-gray-600">
                          {alert.baselineWeeklyAvg}
                        </td>
                        <td className="py-2.5 text-gray-700">{alert.spikeMultiplier}x</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
