# BitByBit HomoHealth

## Product

HomoHealth is a responsive, AI-assisted wellness monitoring dashboard for victims and complainants. It is designed around continuous check-ins, longitudinal well-being signals, explainable distress indicators, and human-in-the-loop support.

This implementation is a prototype. It must not be presented as a medical diagnosis or as a replacement for a trained counsellor, clinician, legal aid provider, protection service, or emergency response.

## Run

```powershell
npm install
npm run dev
```

Open `http://localhost:3000` on the laptop. For phone testing on the same Wi-Fi, use the Network URL printed by Next.js, for example `http://192.168.1.168:3000`.

Production checks:

```powershell
npm run lint
npm run build
npm start
```

## Environment

Create `.env.local` with:

```env
GROQ_API_KEY=your_groq_key
RIME_API_KEY=your_rime_key
```

`QDRANT_URL` and `QDRANT_API_KEY` are reserved for future longitudinal storage and retrieval. Never expose any of these values in client code or commit `.env.local`.

## Important Files

- `src/app/home-dashboard.tsx` - Main responsive dashboard, navigation, score view, trend view, Rime text chat, microphone capture, transcription, and audio playback.
- `src/app/page.tsx` - App route entry point.
- `src/app/globals.css` - HomoHealth visual system, responsive layout, cards, chart, modal, and mobile sidebar styles.
- `src/app/api/interview/route.ts` - Server-side Groq request. Keeps the API key server-only and asks Rime for supportive JSON guidance.
- `src/app/api/transcribe/route.ts` - Server-side Groq Whisper transcription for voice check-ins.
- `src/app/api/tts/route.ts` - Server-side Rime TTS audio generation.
- `src/app/layout.tsx` - Root metadata, fonts, and global CSS loading.
- `public/icon.svg` - App icon.
- `public/starforge-logo.svg` - Previous project logo asset retained for compatibility.
- `package.json` - Dependencies and scripts.
- `next.config.ts` - Next.js configuration.
- `eslint.config.mjs` - ESLint configuration.
- `tsconfig.json` - TypeScript configuration.

## Current User Flow

1. Open the dashboard.
2. Click `Start a check-in` or `Talk to Rime`.
3. Send text with the arrow button or press Enter.
4. Use the microphone button to record a voice check-in.
5. The browser sends audio to `/api/transcribe`.
6. The transcript is evaluated by `/api/interview`.
7. Rime's response is spoken through `/api/tts` when the Rime key is configured.
8. The score and recommended next step update from the AI response.
9. The human support card links to NHAA helpline `14566`.

## Added SIH Features

- Periodic check-in reminder toggle.
- Approved intake channel selector for Web, Chatbot, IVRS, and SMS.
- Monitoring status with last-signal indicator.
- Manual escalation review control for a counsellor or designated official.
- District, State, and National monitoring scope selector.
- Active-case, review-needed, and care-provider summary metrics.
- Recommended intervention selector for counselling, medical support, protection/relocation, legal aid, financial assistance, and rehabilitation.
- Explainability row listing mood, engagement, social connection, and trend as contributing factors.
- Direct assistance actions in the Rime panel for emergency `112`, NHAA counselling `14566`, medical ambulance `108`, and NALSA legal aid.
- Rime safety-plan action and concrete next-step instructions in AI responses.

## Safety and Privacy

- AI responses are instructed not to diagnose.
- Immediate danger or self-harm language should be escalated to a trusted person and local emergency services.
- Automated scores are non-clinical signals only.
- Human oversight is required before intervention decisions.
- Sensitive data should be minimized, anonymized, encrypted, and handled according to applicable privacy law, including India's DPDP Act, 2023.

## Research Context

The original BitByBit SIH brief proposes mood, activity, social connection, multilingual NLP, voice-stress analysis, longitudinal distress prediction, explainability, and routing to counselling, medical support, protection, relocation, legal aid, financial assistance, and rehabilitation.

Useful references:

- WHO mental health fact sheet: https://www.who.int/news-room/fact-sheets/detail/mental-health-strengthening-our-response
- National Human Rights Commission India: https://nhrc.nic.in/
- India Code: https://www.indiacode.nic.in/

## Known Prototype Boundaries

- The trend chart currently uses prototype visual data.
- Navigation controls are same-page prototype destinations until dedicated routes are added.
- District, State, and National counts are demonstration data until connected to an authorised case-management data source.
- Reminder toggles and channel selection are local UI state until notification, IVRS, SMS, and chatbot providers are connected.
- Escalation and intervention controls currently model the human-review workflow; they do not dispatch real cases.
- Care-team and case-management integrations are not connected.
- Voice transcription and TTS require valid provider keys and browser microphone permission.
- Emergency service routing must be validated with local domain experts before deployment.
