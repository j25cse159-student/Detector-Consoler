import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const audio = formData.get("audio");

    if (!(audio instanceof File)) {
      return NextResponse.json({ error: "No audio file provided" }, { status: 400 });
    }

    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "GROQ_API_KEY missing" }, { status: 500 });
    }

    const transcriptionForm = new FormData();
    transcriptionForm.append("file", audio, audio.name || "speech.webm");
    transcriptionForm.append("model", "whisper-large-v3");
    transcriptionForm.append("response_format", "json");
    transcriptionForm.append("temperature", "0");

    const groqResponse = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: transcriptionForm,
    });

    if (!groqResponse.ok) {
      const errText = await groqResponse.text();
      console.error("Transcription API failure:", errText);
      return NextResponse.json({ error: errText }, { status: groqResponse.status });
    }

    const data: { text?: string } = await groqResponse.json();
    return NextResponse.json({ text: data.text || "" });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal Server Error";
    console.error("Transcription route exception:", error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}