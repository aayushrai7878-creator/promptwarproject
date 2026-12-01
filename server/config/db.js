const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");

async function seedDemoOfficer() {
  const existing = await User.findOne({ username: "officer" });
  if (existing) return;

  const passwordHash = await bcrypt.hash("password123", 10);
  await User.create({
    username: "officer",
    passwordHash,
    name: "Demo District Officer",
    role: "officer",
  });
}

async function connectDB(uri) {
  if (!uri) {
    throw new Error("MONGODB_URI is not set in environment variables.");
  }
  await mongoose.connect(uri);
  await seedDemoOfficer();
}

module.exports = { connectDB, seedDemoOfficer };
