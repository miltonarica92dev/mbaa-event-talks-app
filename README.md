# BigQuery Release Hub

A modern, responsive dashboard to monitor official Google Cloud BigQuery release notes, filter updates by category, and easily draft and share updates to Twitter/X.

## 🚀 Features

*   **Live XML Ingestion:** Fetches and parses the official BigQuery Release Notes RSS/Atom feed dynamically.
*   **Granular Parsing:** Slices day-based feed entries into individual feature, change, or deprecation updates.
*   **In-Memory Caching:** Limits outbound external network requests to optimize page loading speeds.
*   **Dynamic Search & Filtering:** Filter release items in real-time by search terms (e.g. `vector`, `billing`) or categories (`Feature`, `Change`, `Deprecated`, `General`).
*   **Multi-Selection & Batching:** Select multiple cards to compose aggregated digests.
*   **Twitter/X Web Intent Integration:** Standardized tweet formatting that dynamically computes length (counting URLs as exactly 23 characters) and warns you before exceeding the 280-character limit.
*   **Aesthetic UI:** Premium dark-themed layout with custom grids, micro-interactions, sidebar stats, and hover-based glow effects.

---

## 🛠️ Tech Stack

*   **Backend:** Python 3, Flask
*   **Frontend:** HTML5, CSS3 (Vanilla), JavaScript (Vanilla ES6)
*   **Feed Parser:** Python `xml.etree.ElementTree`

---

## 📁 Project Structure

```text
bq-releases-notes/
├── app.py              # Flask server, Atom XML fetching, parsing, and routes
├── static/
│   ├── css/
│   │   └── style.css   # Modern dark-theme stylesheet (with card-glow hover effects)
│   └── js/
│       └── app.js      # Client-side state, filtering logic, and Twitter composer
├── templates/
│   └── index.html      # Primary dashboard template
├── .gitignore          # Git exclusion rules (venv, cache, OS specific metadata)
└── README.md           # Project documentation
```

---

## 📦 Setup & Installation

### Prerequisites
Make sure you have **Python 3.8+** installed on your system.

### 1. Clone the repository
```bash
git clone https://github.com/miltonarica92dev/mbaa-event-talks-app.git
cd mbaa-event-talks-app
```

### 2. Set up a Virtual Environment
Create and activate a virtual environment:
```bash
# macOS/Linux
python3 -m venv venv
source venv/bin/activate

# Windows
python -m venv venv
venv\Scripts\activate
```

### 3. Install Dependencies
Flask is the primary dependency of this project. Install it using `pip`:
```bash
pip install Flask
```

---

## 🏃 Running the Application

Start the Flask development server:
```bash
python app.py
```

The application will start on **`http://127.0.0.1:5001`**. Open this URL in your web browser to access the dashboard.

---

## 📝 How to Share Updates

1.  Browse or filter the release list.
2.  Click on any update card to highlight and add it to your selection.
3.  Click **Tweet Selection** at the bottom status bar, or click **Tweet Update** directly on a card.
4.  Refine the auto-composed text in the modal composer.
5.  Click **Tweet Now** to launch the Twitter/X Web Intent editor in a new window.
