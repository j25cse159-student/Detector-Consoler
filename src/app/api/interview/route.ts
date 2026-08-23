import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { history, latestInput, topic } = await req.json();

    if (!latestInput) {
      return NextResponse.json({ error: "No input provided" }, { status: 400 });
    }

    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "GROQ_API_KEY missing" }, { status: 500 });
    }

    // Format full conversation history for context
    const formattedHistory = Array.isArray(history)
      ? history.map((msg: { role: string; text: string }) => `${msg.role.toUpperCase()}: ${msg.text}`).join("\n")
      : `CANDIDATE: ${latestInput}`;

    const systemPrompt = `You are Rime, a calm, trauma-informed AI wellness companion for HomoHealth.
  Topic: ${topic || "a person's emotional well-being, safety, and support needs"}

  CONVERSATION RULES:
  1. Listen without judgment and respond with warmth, clarity, and one gentle follow-up question.
  2. Do not diagnose, make clinical claims, interrogate the person, or imply that an automated score is definitive.
  3. Reflect the person's own words briefly, offer one practical grounding or support step when appropriate, and respect their pace.
  4. If they mention immediate danger, self-harm, or that they are unsafe, encourage contacting a trusted person and local emergency services now. Do not leave them with only an AI response.
  5. Mention human counsellor or legal/protection support when the person asks for it or signals that they need more help.
  6. Give a concrete next step whenever possible. Offer the relevant direct resource: emergency services (112), NHAA counselling (14566), medical ambulance (108), legal aid (NALSA), or a trusted person/safety plan.
  7. Keep responses concise, supportive, and easy to understand. Do not leave the person with reassurance alone.

Previous Conversation History:
${formattedHistory}

Analyze the latest check-in and provide:
1. "response": Your supportive response adhering strictly to the rules above, including a concrete next action.
2. "metrics": Numerical values from 0-100 where correctness means confidence in the signal, clarity means how clearly the person expressed their state, and efficiency means how actionable the next step is. These are wellness signals, not medical scores.
3. "vibe": One word describing tone (e.g., CALM, WORRIED, OVERWHELMED, HOPEFUL).
4. "delivery": One word describing the response tone (e.g., SUPPORTIVE, GENTLE, DIRECT).
5. "speedAlpha": TTS playback speed factor (e.g., 1.0, 1.05, 1.15).
6. "insight": One short, non-clinical sentence for the user's recommended next step.

Return ONLY a valid JSON object matching this schema:
{
  "response": "string",
  "metrics": {
    "correctness": number,
    "clarity": number,
    "efficiency": number
  },
  "vibe": "string",
  "delivery": "string",
  "speedAlpha": number,
  "insight": "string"
}`;

    const groqResponse = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-20b",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: latestInput }
        ],
        response_format: { type: "json_object" },
        temperature: 0.2,
      }),
    });

    if (!groqResponse.ok) {
      const errText = await groqResponse.text();
      console.error("Groq API Failure:", errText);
      return NextResponse.json({ error: errText }, { status: groqResponse.status });
    }

    const groqData = await groqResponse.json();
    const content = JSON.parse(groqData.choices[0].message.content);

    return NextResponse.json(content);
  } catch (error: unknown) {
    console.error("Interview route exception:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}