import { useEffect, useState } from "react";
import { fetchRepeatFlags } from "../api/client";

export default function RepeatTrackerPage() {
  const [flags, setFlags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    fetchRepeatFlags()
      .then((list) => setFlags(list))
      .catch((err) =>
        setError(err.response?.data?.error || "Failed to load repeat flags.")
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Repeat Tracker</h1>
        <p className="text-sm text-gray-600 mt-1">
          Ward and category pairs closed 2+ times or reopened after ticket closure.
        </p>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {loading && <p className="text-sm text-gray-500">Loading repeat tracker...</p>}

      {!loading && !flags.length && (
        <p className="text-sm text-gray-500">
          No repeat-closure hotspots found yet.
        </p>
      )}

      {!loading && flags.length > 0 && (
        <div className="border border-gray-200 rounded bg-white overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-200 bg-white text-sm text-gray-600">
                <th className="py-3 px-4 font-medium">Ward</th>
                <th className="py-3 px-4 font-medium">District</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium">Closed</th>
                <th className="py-3 px-4 font-medium">Reopened</th>
                <th className="py-3 px-4 font-medium">Max Reopens</th>
                <th className="py-3 px-4 font-medium">Repeat &lt; 30d</th>
                <th className="py-3 px-4 font-medium">Flag</th>
              </tr>
            </thead>
            <tbody>
              {flags.map((row) => (
                <tr
                  key={`${row.ward}-${row.category}`}
                  className="border-b border-gray-100 text-sm text-gray-900"
                >
                  <td className="py-3 px-4 font-medium">{row.ward}</td>
                  <td className="py-3 px-4 text-gray-600">{row.district}</td>
                  <td className="py-3 px-4 capitalize">{row.category}</td>
                  <td className="py-3 px-4">{row.closedCount}</td>
                  <td className="py-3 px-4">{row.reopenedCount}</td>
                  <td className="py-3 px-4 font-medium text-blue-600">
                    {row.maxReopenCount}
                  </td>
                  <td className="py-3 px-4">{row.repeatWithin30Days}</td>
                  <td className="py-3 px-4 capitalize">
                    <span
                      className={`px-2 py-0.5 rounded border text-sm ${
                        row.severity === "high"
                          ? "border-blue-600 bg-blue-50 text-blue-600"
                          : "border-gray-200 text-gray-700"
                      }`}
                    >
                      {row.severity}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
