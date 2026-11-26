# SSC Paper Analysis + Gemini AI

## Setup

1. Install dependencies: `npm install`
2. Create `.env.local` in the project root:

```env
GEMINI_API_KEY=your_google_ai_studio_api_key
GEMINI_MODEL=gemini-3.8-flash
```

3. Get a Gemini API key from Google AI Studio: https://aistudio.google.com/app/apikey
4. Start the app: `npm run dev`

The API key is used only by Next.js server routes. Do not expose it through a `NEXT_PUBLIC_` environment variable.

## Gemini features

- `/api/analyze`: reads SSC response-sheet PDFs and extracts question-wise analysis data.
- `/api/translate`: translates question text/options into Hindi.
- `/api/write-pdf`: reads the uploaded PDF and writes editable study notes, summaries, question banks, or reports from the user's instruction.
- Generated content can be edited in the browser and printed / saved as a formatted A4 PDF.

PDF uploads are limited to 30 MB in these routes. For large PDFs, split the file into smaller parts. Always review AI-extracted answers and generated material before using or publishing it.
