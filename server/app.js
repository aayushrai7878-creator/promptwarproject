const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/auth");
const complaintRoutes = require("./routes/complaints");
const analyticsRoutes = require("./routes/analytics");
const clusterRoutes = require("./routes/clusters");
const actionRoutes = require("./routes/actions");

const app = express();

app.use(cors());
app.use(express.json({ limit: "2mb" }));

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", service: "grievance-intel-server" });
});

app.use("/api/auth", authRoutes);
app.use("/api/complaints", complaintRoutes);
app.use("/api", analyticsRoutes);
app.use("/api/clusters", clusterRoutes);
app.use("/api/actions", actionRoutes);

module.exports = app;
