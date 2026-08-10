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
      ? history.map((msg: any) => `${msg.role.toUpperCase()}: ${msg.text}`).join("\n")
      : `CANDIDATE: ${latestInput}`;

    const systemPrompt = `You are a strict, professional technical interviewer evaluating a candidate on data structures and algorithms.
Topic: ${topic || "How would you detect and break a cycle in a singly linked list?"}

EVALUATION & CONVERSATION RULES:
1. Critically analyze the candidate's latest answer for technical correctness, completeness, and edge cases.
2. If the answer is incorrect, flawed, incomplete, or missing crucial steps (such as failing to explain how to break the cycle or handle pointer resets), do NOT complete the interview. Challenge the candidate, point out the logical flaw or missing detail, and ask a probing technical follow-up question.
3. Only append the exact string "[INTERVIEW_COMPLETE]" at the end of your response text if the candidate has successfully and accurately explained or implemented the entire solution, handling core logic and edge cases correctly.
4. Keep your responses concise, professional, and direct.

Previous Conversation History:
${formattedHistory}

Analyze the latest candidate answer and provide:
1. "response": Your response text adhering strictly to the rules above.
2. "metrics": Numerical evaluations (0-100) for correctness, clarity, and efficiency based on their overall progress.
3. "vibe": Single word describing candidate tone (e.g., CONFIDENT, HESITANT, CONFUSED, INCORRECT).
4. "delivery": Interacting tone (e.g., SUPPORTIVE, DIRECT, CHALLENGING).
5. "speedAlpha": TTS playback speed factor (e.g., 1.0, 1.15, 1.25).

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
  "speedAlpha": number
}`;

    const groqResponse = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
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
  } catch (error: any) {
    console.error("Interview route exception:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}