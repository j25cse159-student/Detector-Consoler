import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const text = body.text;
    const speedAlpha = body.speedAlpha ?? 1.0;

    if (!text) {
      return NextResponse.json({ error: "No text provided" }, { status: 400 });
    }

    const apiKey = process.env.RIME_API_KEY;
    if (!apiKey) {
      console.error("Missing RIME_API_KEY in .env.local");
      return NextResponse.json({ error: "RIME_API_KEY missing" }, { status: 500 });
    }

    // Clean payload using Rime's standard accepted parameters
    const rimeResponse = await fetch("https://users.rime.ai/v1/rime-tts", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Accept": "audio/wav",
      },
      body: JSON.stringify({
        speaker: "astra",
        text: text,
        modelId: "v1",
        speedAlpha: Number(speedAlpha),
      }),
    });

    if (!rimeResponse.ok) {
      const errDetail = await rimeResponse.text();
      console.error("Rime API Error Detail:", errDetail);
      return NextResponse.json({ error: errDetail }, { status: rimeResponse.status });
    }

    const audioBuffer = await rimeResponse.arrayBuffer();

    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/wav",
        "Cache-Control": "no-store",
      },
    });
  } catch (error: unknown) {
    console.error("TTS Route Exception:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}