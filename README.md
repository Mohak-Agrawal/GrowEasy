# AI-Powered CSV Importer

GrowEasy software developer assignment - A production-ready AI-powered CSV Importer built with Next.js App Router, Express, TypeScript, and Gemini/OpenAI integration.

## Key Features

1. **Intelligent Field Extraction**: Uses LLM semantic analysis (supporting Gemini 1.5 Flash and GPT-4o-mini) to map arbitrary columns to the standard GrowEasy CRM fields.
2. **Local Preview Engine**: Instantly parses and displays a scrollable preview table with sticky headers, matching the raw structure BEFORE any AI cost is incurred.
3. **Robust Fallback Mapping**: If no AI API keys are configured, the system automatically uses a rule-based mock mapper, keeping the system 100% functional and testable locally.
4. **Data Validation**: Automatically detects contact information, skipping rows that do not have at least an email or mobile phone number.
5. **Download and Export**: Download the fully mapped leads in standard CRM CSV or structured JSON format.
6. **Dark Mode & Premium Glassmorphism UI**: Beautiful theme using Outfit typography, subtle animations, progress bar loaders, and status alerts.

---

## Tech Stack

- **Frontend**: Next.js 16 (App Router), React 19, PapaParse, Lucide Icons, Custom CSS Modules.
- **Backend**: Node.js, Express, TypeScript, Multer, CSV-Parse, Google Generative AI SDK, OpenAI SDK.
- **AI**: Gemini 1.5 Flash / GPT-4o-mini.

---

## Installation & Local Setup

### 1. Clone the repository
```bash
git clone <repository-url>
cd GrowEasy
```

### 2. Configure Environment Variables
Create a `.env` file in the `backend/` directory:
```bash
# Add keys in backend/.env
PORT=5001
GEMINI_API_KEY=your_gemini_api_key
OPENAI_API_KEY=your_openai_api_key
```
*Note: If no API key is supplied, the backend uses a fallback rule-based mapping engine to parse fields dynamically so you can still test it out.*

### 3. Run Backend Server
```bash
cd backend
npm install
npm run dev
```
The backend will run on `http://localhost:5001`.

### 4. Run Frontend Development Server
Open a new terminal session:
```bash
cd frontend
npm install
npm run dev
```
The frontend will run on `http://localhost:3000`.

---

## Evaluation Requirements Implemented

- [x] **Frontend Requirements**: File Picker, Drag & Drop area, Preview Table with sticky headers/scrolling, Confirm Button, Mapped Table showing status statistics (imported, skipped, total).
- [x] **Backend Requirements**: Accepts custom CSV upload, parses into records, batch processes via LLM, returns structured JSON.
- [x] **CRM Rules**: 
  - Validates `crm_status` to only use allowed values (`GOOD_LEAD_FOLLOW_UP`, `DID_NOT_CONNECT`, `BAD_LEAD`, `SALE_DONE`).
  - Matches `data_source` values exactly, else leaves blank.
  - Ensures `created_at` dates parse correctly in JS.
  - Skips invalid rows (missing both email and mobile).
  - Handles multiple emails/phones by appending extras to `crm_note`.
- [x] **Bonus Points**: Drag & drop UI, AI Processing Progress Indicator, Custom Glassmorphic Dark Mode styling, Export mapped results as CSV & JSON, Virtualized styling.
