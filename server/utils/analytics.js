const DAY_MS = 24 * 60 * 60 * 1000;

function computeRepeatFlags(complaints) {
  const groups = new Map();

  for (const c of complaints) {
    const key = `${c.ward}|||${c.category}`;
    if (!groups.has(key)) {
      groups.set(key, {
        ward: c.ward,
        district: c.district || "",
        category: c.category,
        totalComplaints: 0,
        closedCount: 0,
        reopenedCount: 0,
        totalReopens: 0,
        maxReopenCount: 0,
        closedDates: [],
        allDates: [],
      });
    }
    const g = groups.get(key);
    g.totalComplaints += 1;
    const reopenCount = Number(c.reopenCount || 0);
    g.totalReopens += reopenCount;
    if (reopenCount > g.maxReopenCount) g.maxReopenCount = reopenCount;

    const dt = new Date(c.createdAt).getTime();
    if (!Number.isNaN(dt)) g.allDates.push(dt);

    if (c.status === "closed") {
      g.closedCount += 1;
      if (!Number.isNaN(dt)) g.closedDates.push(dt);
    }
    if (c.status === "reopened" || reopenCount > 0) {
      g.reopenedCount += 1;
    }
  }

  const flags = [];
  for (const g of groups.values()) {
    g.closedDates.sort((a, b) => a - b);
    g.allDates.sort((a, b) => a - b);

    // Count complaints filed within 30 days after a prior closed ticket in the same ward+category.
    let repeatWithin30Days = 0;
    if (g.closedDates.length > 0) {
      for (const dt of g.allDates) {
        const hasPriorClose = g.closedDates.some(
          (closedDt) => dt > closedDt && dt - closedDt <= 30 * DAY_MS
        );
        if (hasPriorClose) repeatWithin30Days += 1;
      }
    }

    if (g.closedCount >= 2 || g.maxReopenCount >= 2 || g.reopenedCount >= 2) {
      flags.push({
        ward: g.ward,
        district: g.district,
        category: g.category,
        totalComplaints: g.totalComplaints,
        closedCount: g.closedCount,
        reopenedCount: g.reopenedCount,
        totalReopens: g.totalReopens,
        maxReopenCount: g.maxReopenCount,
        repeatWithin30Days,
        severity:
          g.maxReopenCount >= 3
            ? "high"
            : g.closedCount >= 5 || g.reopenedCount >= 3
              ? "medium"
              : "watch",
      });
    }
  }

  flags.sort(
    (a, b) =>
      b.maxReopenCount - a.maxReopenCount ||
      b.reopenedCount - a.reopenedCount ||
      b.closedCount - a.closedCount
  );

  return flags;
}

function computeSpikeAlerts(complaints) {
  if (!complaints.length) return { alerts: [], windowEnd: null };

  let maxTs = 0;
  let minTs = Infinity;
  for (const c of complaints) {
    const ts = new Date(c.createdAt).getTime();
    if (!Number.isNaN(ts)) {
      if (ts > maxTs) maxTs = ts;
      if (ts < minTs) minTs = ts;
    }
  }
  if (!maxTs) return { alerts: [], windowEnd: null };

  const currentStart = maxTs - 7 * DAY_MS;
  const baselineDays = Math.max(7, (currentStart - minTs) / DAY_MS);
  const baselineWeeks = Math.max(1, baselineDays / 7);

  const buckets = new Map();
  for (const c of complaints) {
    const ts = new Date(c.createdAt).getTime();
    if (Number.isNaN(ts)) continue;
    const key = `${c.ward}|||${c.category}`;
    if (!buckets.has(key)) {
      buckets.set(key, {
        ward: c.ward,
        district: c.district || "",
        category: c.category,
        currentWeekCount: 0,
        baselineTotal: 0,
      });
    }
    const b = buckets.get(key);
    if (ts >= currentStart) {
      b.currentWeekCount += 1;
    } else {
      b.baselineTotal += 1;
    }
  }

  const alerts = [];
  for (const b of buckets.values()) {
    const baselineWeeklyAvg = Number((b.baselineTotal / baselineWeeks).toFixed(2));
    const ratio =
      baselineWeeklyAvg > 0
        ? Number((b.currentWeekCount / baselineWeeklyAvg).toFixed(2))
        : b.currentWeekCount;

    if (b.currentWeekCount >= 5 && (baselineWeeklyAvg === 0 || b.currentWeekCount >= baselineWeeklyAvg * 2)) {
      alerts.push({
        ward: b.ward,
        district: b.district,
        category: b.category,
        currentWeekCount: b.currentWeekCount,
        baselineWeeklyAvg,
        spikeMultiplier: ratio,
      });
    }
  }

  alerts.sort((a, b) => b.currentWeekCount - a.currentWeekCount || b.spikeMultiplier - a.spikeMultiplier);
  return { alerts, windowEnd: new Date(maxTs).toISOString() };
}

module.exports = { computeRepeatFlags, computeSpikeAlerts };
