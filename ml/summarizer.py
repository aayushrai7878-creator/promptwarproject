"""Generate a 2-sentence likely root-cause summary via LLM API or template fallback."""

import os
import httpx

CATEGORY_CAUSE_HINTS = {
    "water": "a localized main pipeline failure, valve disruption, or depleted overhead storage",
    "electricity": "a recurring feeder or transformer fault leaving repairs incomplete after closure",
    "roads": "unrepaired road excavation and drainage waterlogging causing rapid surface damage",
    "ration": "irregular fair price shop timings or e-POS biometric authentication failures",
    "pension": "a stalled bank disbursement batch or verification hold on approved beneficiary records",
}


def template_summary(ward: str, category: str, keywords: list[str], complaints: list[str]) -> str:
    cause_hint = CATEGORY_CAUSE_HINTS.get(
        category, "a shared operational or infrastructure bottleneck"
    )
    kw_text = ", ".join(keywords[:4]) if keywords else category
    sample_count = len(complaints)
    sentence_1 = (
        f"Multiple {category} complaints in {ward} point to {cause_hint} "
        f"rather than isolated household issues."
    )
    sentence_2 = (
        f"This pattern is supported by recurring mentions of {kw_text} across "
        f"{sample_count} sampled citizen reports in the same ward window."
    )
    return f"{sentence_1} {sentence_2}"


async def generate_summary(
    ward: str,
    category: str,
    keywords: list[str],
    complaints: list[str],
) -> tuple[str, str]:
    api_key = (os.getenv("LLM_API_KEY") or "").strip()
    if not api_key:
        return template_summary(ward, category, keywords, complaints), "template"

    prompt = (
        f"You are assisting a municipal grievance officer. Given {len(complaints)} sample "
        f"'{category}' complaints from {ward} (keywords: {', '.join(keywords[:5])}), "
        f"write exactly 2 concise sentences stating the likely root cause and the supporting evidence.\n\n"
        + "\n".join(f"- {text}" for text in complaints[:6])
    )

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            if api_key.startswith("AIza"):
                url = (
                    "https://generativelanguage.googleapis.com/v1beta/models/"
                    f"gemini-2.0-flash:generateContent?key={api_key}"
                )
                resp = await client.post(
                    url,
                    json={"contents": [{"parts": [{"text": prompt}]}]},
                )
                resp.raise_for_status()
                data = resp.json()
                text = (
                    data.get("candidates", [{}])[0]
                    .get("content", {})
                    .get("parts", [{}])[0]
                    .get("text", "")
                    .strip()
                )
                if text:
                    return text, "llm"
            else:
                resp = await client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {api_key}"},
                    json={
                        "model": "gpt-4o-mini",
                        "messages": [{"role": "user", "content": prompt}],
                        "max_tokens": 140,
                        "temperature": 0.2,
                    },
                )
                resp.raise_for_status()
                data = resp.json()
                text = (
                    data.get("choices", [{}])[0]
                    .get("message", {})
                    .get("content", "")
                    .strip()
                )
                if text:
                    return text, "llm"
    except Exception:
        pass

    return template_summary(ward, category, keywords, complaints), "template"
