const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PHONE_REGEX =
  /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,4}\)?[\s.-]?\d{3}[\s.-]?\d{4}|\b\d{10,12}\b|\b0\d{2,4}[\s.-]\d{6,8}\b)/g;

const HINGLISH_MARKERS = new Set([
  "pani",
  "nahi",
  "raha",
  "rahi",
  "hai",
  "hain",
  "bijli",
  "sadak",
  "gaddhe",
  "dukaan",
  "mahine",
  "mein",
  "se",
  "ke",
  "ki",
  "ka",
  "subah",
  "shaam",
  "kharab",
  "band",
  "baar",
  "gaya",
  "gayi",
]);

function redactPII(text) {
  if (!text || typeof text !== "string") return "";
  return text
    .replace(EMAIL_REGEX, "[REDACTED_EMAIL]")
    .replace(PHONE_REGEX, "[REDACTED_PHONE]")
    .trim();
}

function detectLanguage(text) {
  if (!text) return "en";
  if (/[\u0900-\u097F]/.test(text)) return "hi";

  const tokens = text.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  let hits = 0;
  for (const token of tokens) {
    if (HINGLISH_MARKERS.has(token)) hits += 1;
  }
  return hits >= 2 ? "hinglish" : "en";
}

module.exports = { redactPII, detectLanguage };
