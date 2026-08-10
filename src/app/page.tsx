"use client";

import { useState, useRef, useEffect } from "react";
import Editor from "@monaco-editor/react";

interface ChatMessage {
  role: "interviewer" | "candidate";
  text: string;
}

interface Question {
  id: string;
  title: string;
  difficulty: "Easy" | "Medium" | "Hard";
  initialCode: string;
  initialQuestionText: string;
}

const QUESTION_BANK: Question[] = [
  {
    id: "cycle-detection",
    title: "How would you detect and break a cycle in a singly linked list?",
    difficulty: "Medium",
    initialCode: "",
    initialQuestionText: "Welcome! Let's get started. How would you detect and break a cycle in a singly linked list?",
  },
  {
    id: "invert-binary-tree",
    title: "How would you invert a binary tree?",
    difficulty: "Easy",
    initialCode: "",
    initialQuestionText: "Great job! Next, how would you invert a binary tree recursively or iteratively?",
  },
  {
    id: "valid-palindrome",
    title: "How do you check if a string is a valid palindrome ignoring non-alphanumeric characters?",
    difficulty: "Easy",
    initialCode: "",
    initialQuestionText: "Let's look at string manipulation. How do you verify if a string is a valid palindrome?",
  },
  {
    id: "reverse-string",
    title: "How would you reverse a string in-place?",
    difficulty: "Easy",
    initialCode: "",
    initialQuestionText: "Let's do a quick one. How would you reverse a string in-place in C++?",
  },
];

export default function Home() {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const activeQuestion = QUESTION_BANK[currentQuestionIndex];

  // Scoring & Telemetry State
  const [correctness, setCorrectness] = useState(0);
  const [clarity, setClarity] = useState(0);
  const [efficiency, setEfficiency] = useState(0);
  const [vibe, setVibe] = useState("NEUTRAL");
  const [delivery, setDelivery] = useState("SUPPORTIVE");
  const [rimeSpeed, setRimeSpeed] = useState("1.15x");

  // Interaction State
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [code, setCode] = useState<string>(activeQuestion.initialCode);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recognitionRef = useRef<any>(null);

  // Turn-by-turn Conversation History Stack
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([
    {
      role: "interviewer",
      text: activeQuestion.initialQuestionText,
    },
  ]);

  // Initialize Web Speech Recognition
  useEffect(() => {
    if (typeof window !== "undefined") {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = "en-US";

        recognition.onresult = (event: any) => {
          let currentTranscript = "";
          for (let i = event.resultIndex; i < event.results.length; i++) {
            currentTranscript += event.results[i][0].transcript;
          }
          setLiveTranscript(currentTranscript);
        };

        recognition.onerror = (event: any) => {
          console.error("Speech Recognition Error:", event.error);
          setIsRecording(false);
        };

        recognitionRef.current = recognition;
      }
    }
  }, []);

  // Switch to next question
  const handleNextQuestion = () => {
    if (currentQuestionIndex < QUESTION_BANK.length - 1) {
      const nextIdx = currentQuestionIndex + 1;
      setCurrentQuestionIndex(nextIdx);
      setCode(QUESTION_BANK[nextIdx].initialCode);
      setIsCompleted(false);
      setLiveTranscript("");
      setChatHistory([
        {
          role: "interviewer",
          text: QUESTION_BANK[nextIdx].initialQuestionText,
        },
      ]);
    }
  };

  async function processCandidateAnswer(payloadText: string) {
    if (!payloadText.trim()) return;
    setIsProcessing(true);

    // Stop any currently playing audio
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    // Append candidate message to turn-by-turn history
    const updatedHistory: ChatMessage[] = [
      ...chatHistory,
      { role: "candidate", text: payloadText },
    ];
    setChatHistory(updatedHistory);
    setLiveTranscript("");

    try {
      const res = await fetch("/api/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          history: updatedHistory,
          latestInput: payloadText,
          topic: activeQuestion.title,
        }),
      });

      if (!res.ok) throw new Error("Failed to evaluate response");
      const data = await res.json();

      // Update metrics dynamically
      if (data.metrics) {
        if (data.metrics.correctness !== undefined) setCorrectness(data.metrics.correctness);
        if (data.metrics.clarity !== undefined) setClarity(data.metrics.clarity);
        if (data.metrics.efficiency !== undefined) setEfficiency(data.metrics.efficiency);
      }
      if (data.vibe) setVibe(data.vibe);
      if (data.delivery) setDelivery(data.delivery);
      if (data.speedAlpha) setRimeSpeed(`${data.speedAlpha}x`);

      let newAiText = data.response || "Could you expand a bit more on that approach?";

      // Check if interview completed
      if (newAiText.includes("[INTERVIEW_COMPLETE]")) {
        setIsCompleted(true);
        newAiText = newAiText.replace("[INTERVIEW_COMPLETE]", "").trim();
      }

      // Append AI response to chat history
      setChatHistory([
        ...updatedHistory,
        { role: "interviewer", text: newAiText },
      ]);

      // Synthesize and play TTS audio output
      const ttsRes = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: newAiText,
          speedAlpha: data.speedAlpha || 1.15,
        }),
      });

      if (ttsRes.ok) {
        const audioBlob = await ttsRes.blob();
        const audioUrl = URL.createObjectURL(audioBlob);
        const audio = new Audio(audioUrl);
        audioRef.current = audio;
        audio.play().catch((err) => console.error("Playback error:", err));
      }
    } catch (error) {
      console.error("Evaluation pipeline error:", error);
    } finally {
      setIsProcessing(false);
    }
  }

  const handleStartResponse = () => {
    if (isProcessing || isCompleted) return;

    if (!isRecording) {
      // Start Microphone Recording
      setLiveTranscript("");
      setIsRecording(true);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.start();
        } catch (e) {
          console.error("Mic start error:", e);
        }
      }
    } else {
      // Stop Recording and Process Spoken Answer
      setIsRecording(false);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {
          console.error("Mic stop error:", e);
        }
      }

      const spokenText = liveTranscript.trim();
      if (!spokenText) {
        alert("No speech detected. Please speak into your microphone before sending.");
        return;
      }

      processCandidateAnswer(spokenText);
    }
  };

  const handleSubmitCode = () => {
    if (isProcessing || isCompleted || !code.trim()) return;

    // Process ONLY Code Answer
    const codePayload = `[Submitted Code Solution]:\n\`\`\`cpp\n${code}\n\`\`\``;
    processCandidateAnswer(codePayload);
  };

  return (
    <div className="min-h-screen bg-[#070b14] text-white p-8 font-sans">
      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-xl font-bold tracking-widest text-blue-400">STARFORGE INTERVIEW UI</h1>
        <button
          onClick={handleNextQuestion}
          disabled={currentQuestionIndex >= QUESTION_BANK.length - 1}
          className="bg-[#0f172a] hover:bg-[#1e293b] disabled:opacity-40 border border-blue-900/50 text-blue-400 text-xs px-3 py-1.5 rounded uppercase font-semibold"
        >
          + New Topic ({currentQuestionIndex + 1}/{QUESTION_BANK.length})
        </button>
      </div>

      {/* Target Topic Banner */}
      <div className="bg-[#0b1329] border border-blue-900/30 rounded-xl p-6 mb-6 flex justify-between items-center">
        <div>
          <div className="flex items-center gap-2 text-rose-400 text-xs uppercase font-semibold tracking-wider mb-2">
            <span>🎯</span> TARGET TOPIC ({activeQuestion.difficulty})
          </div>
          <h2 className="text-xl font-bold">{activeQuestion.title}</h2>
        </div>
        {isCompleted && (
          <button
            onClick={handleNextQuestion}
            className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs uppercase px-4 py-2 rounded-lg transition-colors"
          >
            Next Question →
          </button>
        )}
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-3 gap-6 mb-6">
        <div className="bg-[#0b1329] border border-blue-900/30 rounded-xl p-5">
          <div className="text-gray-400 text-xs uppercase font-semibold tracking-wider mb-2">
            Technical Correctness
          </div>
          <div className="text-3xl font-extrabold text-blue-400">{correctness}%</div>
        </div>
        <div className="bg-[#0b1329] border border-blue-900/30 rounded-xl p-5">
          <div className="text-gray-400 text-xs uppercase font-semibold tracking-wider mb-2">
            Communication Clarity
          </div>
          <div className="text-3xl font-extrabold text-blue-400">{clarity}%</div>
        </div>
        <div className="bg-[#0b1329] border border-blue-900/30 rounded-xl p-5">
          <div className="text-gray-400 text-xs uppercase font-semibold tracking-wider mb-2">
            Complexity & Efficiency
          </div>
          <div className="text-3xl font-extrabold text-blue-400">{efficiency}%</div>
        </div>
      </div>

      {/* Main Content Area: 3-Column Layout */}
      <div className="grid grid-cols-12 gap-6">
        
        {/* Left Column: Live Turn-by-Turn Transcript (4 cols) */}
        <div className="col-span-4 bg-[#0b1329] border border-blue-900/30 rounded-xl p-6 flex flex-col justify-between min-h-[500px]">
          <div>
            <div className="flex items-center gap-2 text-blue-400 text-xs uppercase font-semibold tracking-wider mb-4">
              <span>🎙️</span> LIVE TRANSCRIPT
            </div>

            {/* Turn-by-Turn Feed */}
            <div className="flex flex-col gap-4 max-h-[380px] overflow-y-auto pr-2">
              {chatHistory.map((msg, index) => (
                <div
                  key={index}
                  className={`p-4 rounded-lg border ${
                    msg.role === "interviewer"
                      ? "bg-[#080e21] border-blue-900/40"
                      : "bg-[#060913] border-purple-900/40"
                  }`}
                >
                  <div
                    className={`text-xs uppercase font-bold tracking-wider mb-2 ${
                      msg.role === "interviewer" ? "text-cyan-400" : "text-purple-400"
                    }`}
                  >
                    {msg.role === "interviewer" ? "AI Interviewer" : "Candidate Input"}
                  </div>
                  <p className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                </div>
              ))}

              {/* Live Speech Recognition Buffer */}
              {isRecording && (
                <div className="p-4 rounded-lg border bg-[#0d091a] border-purple-500/50 animate-pulse">
                  <div className="text-xs uppercase font-bold tracking-wider mb-2 text-purple-400">
                    Listening to Microphone...
                  </div>
                  <p className="text-gray-300 text-sm italic">
                    {liveTranscript || "Speak now..."}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Telemetry Badges */}
          <div className="flex items-center gap-2 mt-6 pt-4 border-t border-blue-900/20 text-[10px]">
            <span className="bg-purple-950/80 border border-purple-700/50 text-purple-300 px-2 py-1 rounded font-mono">
              VIBE: {vibe}
            </span>
            <span className="bg-blue-950/80 border border-blue-700/50 text-blue-300 px-2 py-1 rounded font-mono">
              DELIVERY: {delivery}
            </span>
            <span className="bg-emerald-950/80 border border-emerald-700/50 text-emerald-300 px-2 py-1 rounded font-mono">
              SPEED: {rimeSpeed}
            </span>

          </div>
        </div>

        {/* Middle Column: Monaco Code Workspace (5 cols) */}
        <div className="col-span-5 bg-[#0b1329] border border-blue-900/30 rounded-xl p-5 flex flex-col justify-between min-h-[500px]">
          <div>
            <div className="flex justify-between items-center mb-4">
              <div className="flex items-center gap-2 text-cyan-400 text-xs uppercase font-semibold tracking-wider">
                <span>💻</span> CODE WORKSPACE (C++)
              </div>
            </div>

            <div className="h-[380px] rounded-lg overflow-hidden border border-blue-900/40 mb-4">
              <Editor
                height="100%"
                defaultLanguage="cpp"
                theme="vs-dark"
                value={code}
                onChange={(value) => setCode(value || "")}
                options={{
                  fontSize: 13,
                  minimap: { enabled: false },
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                  padding: { top: 12, bottom: 12 },
                }}
              />
            </div>
          </div>

          {/* Dedicated Code Submission Button */}
          <button
            onClick={handleSubmitCode}
            disabled={isProcessing || isCompleted || !code.trim()}
            className="w-full py-2.5 rounded-lg bg-blue-950/80 hover:bg-blue-900 disabled:opacity-40 border border-blue-500/50 text-blue-300 font-bold text-xs tracking-wider uppercase transition-colors"
          >
            Submit Code Workspace
          </button>
        </div>

        {/* Right Column: Record Control (3 cols) */}
        <div className="col-span-3 bg-[#0b1329] border border-blue-900/30 rounded-xl p-6 flex flex-col items-center justify-between min-h-[500px]">
          <div className="text-xs uppercase font-semibold tracking-wider text-purple-400 self-start">
            SPEECH INTERACTION
          </div>

          <div className="relative flex items-center justify-center my-auto">
            <div
              className={`w-36 h-36 rounded-full border-2 border-purple-500/40 flex items-center justify-center ${
                isRecording ? "animate-ping border-purple-400 bg-purple-900/20" : ""
              }`}
            >
              <div className="w-28 h-28 rounded-full border border-purple-400/20 flex items-center justify-center text-xs text-purple-300 font-semibold">
                {isCompleted ? "COMPLETED" : isRecording ? "LISTENING" : "READY"}
              </div>
            </div>
          </div>

          {isCompleted ? (
            <button
              onClick={handleNextQuestion}
              disabled={currentQuestionIndex >= QUESTION_BANK.length - 1}
              className="w-full py-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 font-bold text-xs tracking-wider uppercase text-white transition-colors"
            >
              {currentQuestionIndex >= QUESTION_BANK.length - 1 ? "ALL TOPICS COMPLETED" : "NEXT QUESTION →"}
            </button>
          ) : (
            <button
              onClick={handleStartResponse}
              disabled={isProcessing}
              className={`w-full py-3.5 rounded-lg border font-bold text-sm tracking-wider uppercase transition-colors ${
                isProcessing
                  ? "bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed"
                  : isRecording
                  ? "bg-rose-950/80 border-rose-500 text-rose-300 hover:bg-rose-900"
                  : "bg-[#0b1329] border-cyan-500/50 hover:bg-cyan-950/40 text-cyan-400"
              }`}
            >
              {isProcessing ? "EVALUATING TURN..." : isRecording ? "SEND SPEECH RESPONSE" : "START SPEECH RESPONSE"}
            </button>
          )}
        </div>

      </div>
    </div>
  );
}