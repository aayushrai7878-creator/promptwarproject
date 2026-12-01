"""Generate ~1000 synthetic CM Helpline 181 style grievance complaints.

Includes Hindi (Devanagari), English, and Hinglish complaints across five
categories (water, electricity, roads, ration, pension) with three planted
patterns for demo and testing:
1. 50 "no water" complaints in one ward within the last 10 days.
2. One ward + category service closed and reopened 3 times.
3. A sudden spike in one category in the last 7 days.

All locations are ward-level only. A few rows include synthetic placeholder
phone numbers or emails so Stage 2 PII redaction can be verified.
"""

from datetime import datetime, timedelta
from pathlib import Path
import random

from faker import Faker
import pandas as pd

SEED = 42
TOTAL_ROWS = 1000
OUTPUT_PATH = Path(__file__).resolve().parent / "complaints.csv"

WARDS = [
    ("Ward 1 - Arera", "Bhopal"),
    ("Ward 4 - Kolar", "Bhopal"),
    ("Ward 7 - TT Nagar", "Bhopal"),
    ("Ward 14 - Govindpura", "Bhopal"),
    ("Ward 12 - Vijay Nagar", "Indore"),
    ("Ward 19 - Rajwada", "Indore"),
    ("Ward 22 - Palasia", "Indore"),
    ("Ward 25 - Rau", "Indore"),
    ("Ward 3 - Civil Lines", "Jabalpur"),
    ("Ward 8 - Wright Town", "Jabalpur"),
    ("Ward 15 - Garha", "Jabalpur"),
    ("Ward 20 - Adhartal", "Jabalpur"),
]

DEPARTMENTS = {
    "water": ["PHED", "Municipal Water Works"],
    "electricity": ["DISCOM", "State Electricity Board"],
    "roads": ["PWD", "Municipal Works"],
    "ration": ["Food & Civil Supplies"],
    "pension": ["Social Welfare Dept", "Treasury Pension Cell"],
}

TEMPLATES = {
    "water": [
        "No water supply in our ward for the past three days.",
        "Tap water pressure is extremely low and muddy water is coming.",
        "Drinking water pipeline is leaking heavily near the main crossing.",
        "Pani nahi aa raha hai subah se, tankar bhi nahi aaya.",
        "Nal mein ganda pani aa raha hai, supply band hai.",
        "Ward mein 4 din se pani ki supply bilkul band hai.",
        "पिछले तीन दिनों से नल में पानी नहीं आ रहा है।",
        "पेयजल पाइपलाइन में लीकेज के कारण गंदा पानी आ रहा है।",
        "सुबह की सप्लाई में पानी बहुत कम दबाव से आ रहा है।",
    ],
    "electricity": [
        "Frequent unscheduled power cuts lasting 5 to 6 hours daily.",
        "Street lights in the ward have not been working for a week.",
        "Voltage fluctuation is damaging household appliances.",
        "Bijli subah se gayi hui hai, transformer kharab hai.",
        "Raat ko baar baar light jaati hai aur street light band hai.",
        "Transformer se spark aa raha hai, complaint par action nahi hua.",
        "पिछले कई दिनों से बिजली की अघोषित कटौती हो रही है।",
        "वार्ड की स्ट्रीट लाइटें एक सप्ताह से बंद पड़ी हैं।",
        "वोल्टेज बहुत कम ज्यादा हो रहा है जिससे उपकरण खराब हो रहे हैं।",
    ],
    "roads": [
        "Deep potholes on the main ward road are causing accidents.",
        "Road surface is broken and waterlogged after light rain.",
        "Dug-up road for cable work has not been repaired for a month.",
        "Main road par bade gaddhe hain, chalna mushkil ho gaya hai.",
        "Baarish ke baad sadak par pani bhar jata hai, repair nahi hui.",
        "Sadak khudi padi hai aur mitti se dhool ud rahi hai.",
        "मुख्य सड़क पर बड़े गड्ढे हो गए हैं जिससे दुर्घटना का खतरा है।",
        "बारिश के कारण सड़क पर जलभराव की समस्या बनी हुई है।",
        "खुदाई के बाद सड़क की मरम्मत नहीं की गई है।",
    ],
    "ration": [
        "Fair price shop is closed during working hours and ration is delayed.",
        "Monthly wheat and rice quota was not distributed this month.",
        "Biometric POS machine at ration shop is failing repeatedly.",
        "Ration dukaan samay par nahi khulti aur gehu chawal nahi mila.",
        "Is mahine ka ration abhi tak nahi mila, machine kharab bata rahe hain.",
        "Ration card me naam hone ke baad bhi anaj kam diya ja raha hai.",
        "उचित मूल्य की दुकान समय पर नहीं खुलती और राशन नहीं मिल रहा है।",
        "इस महीने का गेहूं और चावल अभी तक वितरित नहीं किया गया है।",
        "राशन दुकान की ई-पॉस मशीन बार-बार खराब हो रही है।",
    ],
    "pension": [
        "Old age pension has not been credited for the last three months.",
        "Widow pension status shows approved but bank transfer is pending.",
        "Disability pension stopped suddenly without any notice.",
        "Vridhavastha pension 3 mahine se khate mein nahi aayi hai.",
        "Vidhwa pension ruki hui hai, office ke chakkar lagane pad rahe hain.",
        "Pension portal par approved dikhata hai par paisa nahi aaya.",
        "पिछले तीन महीने से वृद्धावस्था पेंशन खाते में नहीं आई है।",
        "विधवा पेंशन बिना किसी सूचना के रोक दी गई है।",
        "दिव्यांग पेंशन स्वीकृत होने के बावजूद भुगतान लंबित है।",
    ],
}

PLANTED_WATER_TEMPLATES = [
    "No water supply in Ward 14 for the last four days, overhead tank is empty.",
    "Complete water cut since Monday; no tanker or pipeline supply received.",
    "Tap water has completely stopped in our block of the ward.",
    "Pani nahi aa raha hai 4 din se, pipeline mein supply band hai.",
    "Subah shaam bilkul pani nahi aa raha, tanki sukhi padi hai.",
    "Ward 14 mein pani ki supply 5 din se band hai, turant chalu karwayein.",
    "पिछले चार दिनों से नल में पानी नहीं आ रहा है, टंकी खाली है।",
    "पेयजल आपूर्ति पूरी तरह बंद है, कृपया पानी की सप्लाई बहाल करें।",
    "सुबह से पानी नहीं आया है और टैंकर भी नहीं पहुंचा है।",
]

PLANTED_REOPEN_TEMPLATES = [
    "Transformer fault in Ward 7 keeps tripping again right after ticket closure.",
    "Power outage complaint was marked closed without fixing the feeder line.",
    "Bijli phir chali gayi, complaint bina fix kiye close kar di gayi.",
    "बिजली की समस्या ठीक हुए बिना ही शिकायत बंद कर दी गई है, फिर से कटौती हो रही है।",
]

PLANTED_SPIKE_TEMPLATES = [
    "Severe road damage and deep potholes across Ward 22 after drainage work.",
    "Main road in Ward 22 is completely broken and flooded with rainwater.",
    "Ward 22 ki mukhya sadak toot gayi hai aur bade gaddhe ho gaye hain.",
    "Baarish se sadak par gaddhe aur jalbharav hai, gaadi chalana mushkil hai.",
    "वार्ड 22 की मुख्य सड़क पर बड़े गड्ढे और जलभराव से आवागमन बाधित है।",
]


def _random_timestamp(rng: random.Random, now: datetime, min_days_ago: int, max_days_ago: int) -> str:
    days_ago = rng.uniform(min_days_ago, max_days_ago)
    dt = now - timedelta(days=days_ago)
    return dt.strftime("%Y-%m-%dT%H:%M:%S")


def _maybe_attach_synthetic_pii(text: str, rng: random.Random, fake: Faker) -> str:
    # Attach clearly synthetic contact strings to ~4% of rows so PII redaction can be tested.
    roll = rng.random()
    if roll < 0.02:
        phone = f"98000{rng.randint(10000, 99999)}"
        return f"{text} Call {phone} for update."
    if roll < 0.04:
        return f"{text} Reply on {fake.user_name()}@example.com."
    return text


def generate_complaints(total_rows: int = TOTAL_ROWS, seed: int = SEED) -> pd.DataFrame:
    rng = random.Random(seed)
    fake = Faker("en_IN")
    fake.seed_instance(seed)
    now = datetime.now().replace(microsecond=0)

    rows = []
    idx = 1

    def add_row(
        text: str,
        category: str,
        department: str,
        ward: str,
        district: str,
        created_at: str,
        status: str,
        reopen_count: int,
    ) -> None:
        nonlocal idx
        rows.append(
            {
                "id": f"CMP-{idx:04d}",
                "text": text,
                "category": category,
                "department": department,
                "ward": ward,
                "district": district,
                "created_at": created_at,
                "status": status,
                "reopen_count": reopen_count,
            }
        )
        idx += 1

    # Pattern 1: 50 "no water" complaints in Ward 14 - Govindpura within the last 10 days.
    for i in range(50):
        text = PLANTED_WATER_TEMPLATES[i % len(PLANTED_WATER_TEMPLATES)]
        dept = DEPARTMENTS["water"][i % len(DEPARTMENTS["water"])]
        created_at = _random_timestamp(rng, now, 0, 9.5)
        status = rng.choices(["open", "in_progress", "closed"], weights=[0.55, 0.30, 0.15])[0]
        add_row(text, "water", dept, "Ward 14 - Govindpura", "Bhopal", created_at, status, 0)

    # Pattern 2: One ward + category (Ward 7 - TT Nagar, electricity) closed and reopened 3 times.
    reopen_dates = [28, 21, 14, 5]
    for i, days_ago in enumerate(reopen_dates):
        text = PLANTED_REOPEN_TEMPLATES[i % len(PLANTED_REOPEN_TEMPLATES)]
        is_latest = i == len(reopen_dates) - 1
        status = "reopened" if is_latest else "closed"
        reopen_count = 3 if is_latest else 1
        created_at = (now - timedelta(days=days_ago)).strftime("%Y-%m-%dT%H:%M:%S")
        add_row(text, "electricity", "DISCOM", "Ward 7 - TT Nagar", "Bhopal", created_at, status, reopen_count)

    # Pattern 3: Sudden spike in roads complaints in Ward 22 - Palasia in the last 7 days.
    for i in range(46):
        text = PLANTED_SPIKE_TEMPLATES[i % len(PLANTED_SPIKE_TEMPLATES)]
        dept = DEPARTMENTS["roads"][i % len(DEPARTMENTS["roads"])]
        created_at = _random_timestamp(rng, now, 0, 6.5)
        status = rng.choices(["open", "in_progress", "closed"], weights=[0.6, 0.25, 0.15])[0]
        add_row(text, "roads", dept, "Ward 22 - Palasia", "Indore", created_at, status, 0)

    # Fill remaining rows with balanced baseline data over days 8..60 (keeping roads spike sharp).
    categories = list(TEMPLATES.keys())
    remaining = max(0, total_rows - len(rows))
    for _ in range(remaining):
        category = rng.choice(categories)
        ward, district = rng.choice(WARDS)
        # Keep Ward 22 roads low in the baseline so the 7-day spike stands out cleanly.
        if category == "roads" and ward == "Ward 22 - Palasia":
            ward, district = "Ward 12 - Vijay Nagar", "Indore"

        min_days = 8 if category == "roads" else 0
        created_at = _random_timestamp(rng, now, min_days, 60)
        text = _maybe_attach_synthetic_pii(rng.choice(TEMPLATES[category]), rng, fake)
        dept = rng.choice(DEPARTMENTS[category])
        status = rng.choices(["closed", "open", "in_progress", "reopened"], weights=[0.55, 0.22, 0.15, 0.08])[0]
        reopen_count = 1 if status == "reopened" else rng.choices([0, 1], weights=[0.9, 0.1])[0]
        add_row(text, category, dept, ward, district, created_at, status, reopen_count)

    df = pd.DataFrame(rows)
    df = df.sort_values("created_at", ascending=False).reset_index(drop=True)
    return df


if __name__ == "__main__":
    df = generate_complaints()
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUTPUT_PATH, index=False, encoding="utf-8-sig")
    print(f"Generated {len(df)} complaints at {OUTPUT_PATH}")
