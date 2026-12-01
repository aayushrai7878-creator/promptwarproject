import { useEffect, useState } from "react";
import {
  fetchClusterDetail,
  fetchClusters,
  recomputeClusters,
} from "../api/client";

export default function ClustersPage() {
  const [clusters, setClusters] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [recomputing, setRecomputing] = useState(false);
  const [error, setError] = useState("");

  async function loadClusters() {
    setLoading(true);
    setError("");
    try {
      const list = await fetchClusters();
      setClusters(list);
      if (list.length && !selectedId) {
        setSelectedId(list[0].clusterId);
      }
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load clusters.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadClusters();
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    fetchClusterDetail(selectedId)
      .then((data) => {
        if (!cancelled) setDetail(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.response?.data?.error || "Failed to load cluster details.");
        }
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  async function handleRecompute() {
    setRecomputing(true);
    setError("");
    try {
      await recomputeClusters();
      setSelectedId(null);
      await loadClusters();
    } catch (err) {
      setError(
        err.response?.data?.error || "Could not reach ML service on port 8000."
      );
    } finally {
      setRecomputing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            Root-Cause Clusters
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Near-duplicate complaints in Hindi, English, and Hinglish grouped per ward.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRecompute}
          disabled={recomputing}
          className="px-4 py-2 text-sm font-medium text-blue-600 border border-blue-200 bg-white rounded hover:bg-blue-50 disabled:opacity-60"
        >
          {recomputing ? "Clustering..." : "Recompute Clusters"}
        </button>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {loading && <p className="text-sm text-gray-500">Loading clusters...</p>}

      {!loading && !clusters.length && (
        <p className="text-sm text-gray-500">
          No clusters found. Upload complaints.csv on the Dashboard with the ML service running.
        </p>
      )}

      {!loading && clusters.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-3">
            {clusters.map((c) => {
              const active = c.clusterId === selectedId;
              return (
                <button
                  key={c.clusterId}
                  type="button"
                  onClick={() => setSelectedId(c.clusterId)}
                  className={`w-full text-left border rounded p-4 bg-white ${
                    active ? "border-blue-600 bg-blue-50" : "border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-semibold text-gray-900">
                      {c.ward}
                    </span>
                    <span className="text-sm font-medium text-blue-600">
                      {c.complaintCount} tickets
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 capitalize mt-1">
                    {c.category} {c.district ? `· ${c.district}` : ""}
                  </p>
                  <p className="text-sm text-gray-500 mt-2 line-clamp-2">
                    {c.summary}
                  </p>
                  <p className="text-sm text-blue-600 mt-2">
                    {c.aiLabel || "AI suggestion, officer decides"}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7">
            {detailLoading && (
              <p className="text-sm text-gray-500">Loading cluster details...</p>
            )}
            {!detailLoading && detail && (
              <div className="border border-gray-200 rounded bg-white p-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-4">
                  <div>
                    <h2 className="text-base font-semibold text-gray-900">
                      {detail.cluster.ward} —{" "}
                      <span className="capitalize">{detail.cluster.category}</span>
                    </h2>
                    <p className="text-sm text-gray-500 mt-0.5">
                      {detail.cluster.clusterId} · {detail.cluster.complaintCount} grouped complaints
                    </p>
                  </div>
                  <span className="text-sm px-2.5 py-1 border border-blue-200 bg-blue-50 text-blue-600 rounded">
                    {detail.cluster.aiLabel || "AI suggestion, officer decides"}
                  </span>
                </div>

                <div>
                  <p className="text-sm font-medium text-gray-700 mb-1">
                    Likely Root Cause
                  </p>
                  <p className="text-sm text-gray-900 leading-relaxed">
                    {detail.cluster.summary}
                  </p>
                </div>

                <div>
                  <p className="text-sm font-medium text-gray-700 mb-2">
                    Top Keywords
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(detail.cluster.keywords || []).map((kw) => (
                      <span
                        key={kw}
                        className="text-sm px-2.5 py-1 border border-gray-200 rounded text-gray-700 bg-white"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-sm font-medium text-gray-700 mb-2">
                    Example Complaints ({detail.complaints.length})
                  </p>
                  <div className="overflow-x-auto border border-gray-200 rounded">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-gray-200 bg-white text-sm text-gray-600">
                          <th className="py-2 px-3 font-medium">ID</th>
                          <th className="py-2 px-3 font-medium">Complaint</th>
                          <th className="py-2 px-3 font-medium">Lang</th>
                          <th className="py-2 px-3 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.complaints.slice(0, 12).map((item) => (
                          <tr
                            key={item.complaintId}
                            className="border-b border-gray-100 text-sm text-gray-900"
                          >
                            <td className="py-2 px-3 whitespace-nowrap text-gray-600">
                              {item.complaintId}
                            </td>
                            <td className="py-2 px-3">{item.text}</td>
                            <td className="py-2 px-3 uppercase text-gray-500">
                              {item.language}
                            </td>
                            <td className="py-2 px-3 capitalize text-gray-700">
                              {item.status}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
