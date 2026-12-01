const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const { redactPII, detectLanguage } = require("../utils/pii");
const { normalizeCategory } = require("../utils/taxonomy");
const { computeRepeatFlags, computeSpikeAlerts } = require("../utils/analytics");

describe("PII redaction and language detection", () => {
  it("strips phone numbers and emails while preserving ward numbers", () => {
    const input = "Ward 14 has no water. Call +91 9800012345 or email citizen.test@example.com.";
    const output = redactPII(input);
    assert.ok(!output.includes("9800012345"));
    assert.ok(!output.includes("citizen.test@example.com"));
    assert.ok(output.includes("[REDACTED_PHONE]"));
    assert.ok(output.includes("[REDACTED_EMAIL]"));
    assert.ok(output.includes("Ward 14"));
  });

  it("detects Hindi, Hinglish, and English", () => {
    assert.equal(detectLanguage("नल में पानी नहीं आ रहा है।"), "hi");
    assert.equal(detectLanguage("Pani nahi aa raha hai subah se"), "hinglish");
    assert.equal(detectLanguage("No water supply in our ward."), "en");
  });
});

describe("Taxonomy mapping", () => {
  it("maps varied raw categories and departments into canonical categories", () => {
    assert.equal(normalizeCategory("Drinking Water", "PHED"), "water");
    assert.equal(normalizeCategory("Transformer", "DISCOM"), "electricity");
    assert.equal(normalizeCategory("", "PWD"), "roads");
    assert.equal(normalizeCategory("Fair Price Shop", "Food & Civil Supplies"), "ration");
    assert.equal(normalizeCategory("Old Age Pension", "Social Welfare"), "pension");
  });
});

describe("Repeat flags and spike alerts", () => {
  it("flags ward+category pairs with 2+ closures or 3 reopens", () => {
    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;
    const complaints = [
      { ward: "Ward 7 - TT Nagar", district: "Bhopal", category: "electricity", status: "closed", reopenCount: 1, createdAt: new Date(now - 20 * day) },
      { ward: "Ward 7 - TT Nagar", district: "Bhopal", category: "electricity", status: "closed", reopenCount: 1, createdAt: new Date(now - 10 * day) },
      { ward: "Ward 7 - TT Nagar", district: "Bhopal", category: "electricity", status: "reopened", reopenCount: 3, createdAt: new Date(now - 2 * day) },
    ];
    const flags = computeRepeatFlags(complaints);
    assert.equal(flags.length, 1);
    assert.equal(flags[0].maxReopenCount, 3);
    assert.equal(flags[0].severity, "high");
    assert.equal(flags[0].repeatWithin30Days, 2);
  });

  it("detects a sudden spike in the last 7 days vs baseline", () => {
    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;
    const complaints = [];
    for (let d = 14; d <= 42; d += 7) {
      complaints.push({ ward: "Ward 22 - Palasia", district: "Indore", category: "roads", createdAt: new Date(now - d * day) });
    }
    for (let i = 0; i < 10; i += 1) {
      complaints.push({ ward: "Ward 22 - Palasia", district: "Indore", category: "roads", createdAt: new Date(now - 2 * day) });
    }
    const { alerts } = computeSpikeAlerts(complaints);
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].ward, "Ward 22 - Palasia");
    assert.equal(alerts[0].currentWeekCount, 10);
  });
});
