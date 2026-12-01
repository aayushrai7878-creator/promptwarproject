"""Multilingual complaint embedding, per-ward clustering, and keyword extraction."""

from collections import Counter, defaultdict
import re
import threading
from typing import Callable, Iterable

import numpy as np
from sklearn.cluster import AgglomerativeClustering
from sklearn.feature_extraction.text import TfidfVectorizer

MODEL_NAME = "paraphrase-multilingual-MiniLM-L12-v2"

STOPWORDS = {
    "the", "and", "for", "are", "was", "with", "not", "has", "have", "had",
    "this", "that", "from", "our", "last", "days", "day", "week", "month",
    "months", "ward", "complaint", "hai", "hain", "mein", "nahi", "raha",
    "rahi", "se", "ki", "ka", "ke", "ko", "par", "bhi", "aur", "aa", "ho",
    "gaya", "gayi", "hue", "hui", "din", "dino", "pichle", "redacted",
    "redacted_phone", "redacted_email",
}

# Light Hinglish glosses appended only to the embedding input so Romanized Hindi
# ("pani nahi aa raha") aligns tightly with English ("no water supply") and Hindi.
HINGLISH_GLOSSES = {
    "pani": "water",
    "jal": "water",
    "nal": "tap water",
    "tanki": "water tank",
    "bijli": "electricity power",
    "sadak": "road",
    "gaddhe": "potholes",
    "jalbharav": "waterlogging flooding",
    "dukaan": "shop",
    "anaj": "grain ration",
    "gehu": "wheat",
    "chawal": "rice",
    "vridhavastha": "old age",
    "vidhwa": "widow",
    "band": "stopped closed",
    "kharab": "faulty broken",
    "toot": "broken damaged",
}

_model_instance = None
_model_lock = threading.Lock()


def enrich_for_embedding(text: str) -> str:
    tokens = re.findall(r"[a-zA-Z]+", text.lower())
    glosses = [HINGLISH_GLOSSES[t] for t in tokens if t in HINGLISH_GLOSSES]
    if not glosses:
        return text
    return f"{text} ({' '.join(dict.fromkeys(glosses))})"


def get_embedder() -> Callable[[list[str]], np.ndarray]:
    global _model_instance
    if _model_instance is None:
        with _model_lock:
            if _model_instance is None:
                from sentence_transformers import SentenceTransformer

                _model_instance = SentenceTransformer(MODEL_NAME)

    def _encode(texts: list[str]) -> np.ndarray:
        enriched = [enrich_for_embedding(t) for t in texts]
        vectors = _model_instance.encode(
            enriched, normalize_embeddings=True, show_progress_bar=False
        )
        return np.asarray(vectors, dtype=np.float32)

    return _encode


def extract_keywords(texts: Iterable[str], top_k: int = 5) -> list[str]:
    docs = [t.strip() for t in texts if t and t.strip()]
    if not docs:
        return []

    try:
        vectorizer = TfidfVectorizer(
            max_features=30,
            token_pattern=r"(?u)\b[^\W\d_]{3,}\b",
        )
        matrix = vectorizer.fit_transform(docs)
        scores = np.asarray(matrix.mean(axis=0)).ravel()
        terms = vectorizer.get_feature_names_out()
        ranked = [
            terms[i]
            for i in scores.argsort()[::-1]
            if terms[i].lower() not in STOPWORDS
        ]
        if ranked:
            return ranked[:top_k]
    except ValueError:
        pass

    counts: Counter[str] = Counter()
    for doc in docs:
        for tok in re.findall(r"[^\W\d_]{3,}", doc.lower()):
            if tok not in STOPWORDS:
                counts[tok] += 1
    return [word for word, _ in counts.most_common(top_k)]


def cluster_complaints(
    complaints: list[dict],
    embedder: Callable[[list[str]], np.ndarray] | None = None,
    distance_threshold: float = 0.45,
    min_cluster_size: int = 3,
) -> list[dict]:
    if not complaints:
        return []

    encode = embedder or get_embedder()

    by_ward: dict[str, list[dict]] = defaultdict(list)
    for item in complaints:
        by_ward[item["ward"]].append(item)

    results = []
    cluster_seq = 1

    for ward, ward_items in by_ward.items():
        if len(ward_items) < min_cluster_size:
            continue

        texts = [item["text"] for item in ward_items]
        embeddings = encode(texts)

        # Normalize vectors defensively for cosine clustering.
        norms = np.linalg.norm(embeddings, axis=1, keepdims=True)
        norms[norms == 0] = 1.0
        embeddings = embeddings / norms

        clustering = AgglomerativeClustering(
            n_clusters=None,
            metric="cosine",
            linkage="average",
            distance_threshold=distance_threshold,
        )
        labels = clustering.fit_predict(embeddings)

        grouped: dict[int, list[dict]] = defaultdict(list)
        for item, label in zip(ward_items, labels):
            grouped[int(label)].append(item)

        for group_items in grouped.values():
            if len(group_items) < min_cluster_size:
                continue

            cat_counts = Counter(g.get("category") or "other" for g in group_items)
            primary_category = cat_counts.most_common(1)[0][0]
            district = next((g.get("district", "") for g in group_items if g.get("district")), "")
            keywords = extract_keywords([g["text"] for g in group_items], top_k=5)

            results.append(
                {
                    "cluster_id": f"CLU-{cluster_seq:03d}",
                    "ward": ward,
                    "district": district,
                    "category": primary_category,
                    "member_ids": [g["id"] for g in group_items],
                    "complaint_count": len(group_items),
                    "keywords": keywords,
                }
            )
            cluster_seq += 1

    results.sort(key=lambda c: c["complaint_count"], reverse=True)
    return results
