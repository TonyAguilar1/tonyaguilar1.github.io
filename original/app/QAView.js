"use client";

import { useState, useEffect, useMemo } from "react";
import { supabase } from "../lib/supabaseClient";

const TOKENS = {
  ink: "#1C2024",
  panel: "#F8F7F2",
  panelEdge: "#D8D5CB",
  yellow: "#F5B700",
  blue: "#2C4A7C",
  green: "#3D8361",
  red: "#C1443A",
  muted: "#6B6F73",
};

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "10px 12px",
  fontSize: 15,
  border: `1.5px solid ${TOKENS.panelEdge}`,
  borderRadius: 5,
  background: "#fff",
  color: TOKENS.ink,
  outline: "none",
};

function genQId() {
  return `Q-${Math.floor(10000 + Math.random() * 90000)}`;
}
function genAId() {
  return `A-${Math.floor(10000 + Math.random() * 90000)}`;
}

function timeAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const hrs = Math.floor(diff / (1000 * 60 * 60));
  if (hrs < 1) return "just now";
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function QAView() {
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [showAskForm, setShowAskForm] = useState(false);

  const [askForm, setAskForm] = useState({ title: "", body: "", city: "" });
  const [answerBody, setAnswerBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitMsg, setSubmitMsg] = useState(null);

  async function loadAll() {
    setLoading(true);
    const [{ data: qData, error: qError }, { data: aData, error: aError }] = await Promise.all([
      supabase.from("qa_questions").select("*").order("created_at", { ascending: false }).limit(300),
      supabase.from("qa_answers").select("*").order("created_at", { ascending: true }).limit(1000),
    ]);

    if (qError || aError) {
      setError("Couldn't load the Q&A board. Make sure migration_002_wiki_qa.sql has been run in Supabase.");
    } else {
      setQuestions(qData || []);
      setAnswers(aData || []);
      setError(null);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadAll();
  }, []);

  const answerCounts = useMemo(() => {
    const counts = {};
    answers.forEach((a) => {
      counts[a.question_id] = (counts[a.question_id] || 0) + 1;
    });
    return counts;
  }, [answers]);

  const selectedQuestion = questions.find((q) => q.id === selectedId);
  const selectedAnswers = answers.filter((a) => a.question_id === selectedId);

  async function handleAsk(e) {
    e.preventDefault();
    setSubmitMsg(null);
    if (!askForm.title.trim() || !askForm.body.trim()) {
      setSubmitMsg({ type: "error", text: "Add a title and some detail before posting." });
      return;
    }
    setSubmitting(true);
    const newQ = {
      id: genQId(),
      title: askForm.title.trim(),
      body: askForm.body.trim(),
      city: askForm.city.trim() || null,
    };
    const { error: insertError } = await supabase.from("qa_questions").insert(newQ);
    if (insertError) {
      setSubmitMsg({ type: "error", text: "Couldn't post your question. Try again in a moment." });
    } else {
      setAskForm({ title: "", body: "", city: "" });
      setShowAskForm(false);
      await loadAll();
      setSelectedId(newQ.id);
    }
    setSubmitting(false);
  }

  async function handleAnswer(e) {
    e.preventDefault();
    if (!answerBody.trim()) return;
    setSubmitting(true);
    const newA = { id: genAId(), question_id: selectedId, body: answerBody.trim() };
    const { error: insertError } = await supabase.from("qa_answers").insert(newA);
    if (!insertError) {
      setAnswerBody("");
      await loadAll();
    }
    setSubmitting(false);
  }

  if (loading) return <div style={{ color: TOKENS.muted, fontSize: 14, padding: "20px 0" }}>Loading Q&A board…</div>;

  if (error) {
    return (
      <div style={{ background: "#FDECEA", border: `1px solid ${TOKENS.red}`, color: TOKENS.red, padding: "10px 14px", borderRadius: 6, fontSize: 13.5 }}>
        {error}
      </div>
    );
  }

  // Question detail view
  if (selectedQuestion) {
    return (
      <div style={{ maxWidth: 720 }}>
        <button
          onClick={() => setSelectedId(null)}
          style={{ background: "none", border: "none", color: TOKENS.blue, fontSize: 13.5, cursor: "pointer", padding: 0, marginBottom: 16, fontWeight: 600 }}
        >
          ← Back to all questions
        </button>
        <h2 style={{ fontFamily: "'Oswald', sans-serif", fontWeight: 700, fontSize: 22, margin: "0 0 6px 0" }}>{selectedQuestion.title}</h2>
        <div style={{ fontSize: 12.5, color: TOKENS.muted, marginBottom: 14 }}>
          {selectedQuestion.city ? `${selectedQuestion.city} · ` : ""}
          {timeAgo(selectedQuestion.created_at)}
        </div>
        <div style={{ fontSize: 15, lineHeight: 1.6, marginBottom: 24, whiteSpace: "pre-wrap" }}>{selectedQuestion.body}</div>

        <div style={{ borderTop: `1.5px solid ${TOKENS.panelEdge}`, paddingTop: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: TOKENS.muted, marginBottom: 12, textTransform: "uppercase", letterSpacing: 0.4 }}>
            {selectedAnswers.length} Answer{selectedAnswers.length === 1 ? "" : "s"}
          </div>
          {selectedAnswers.length === 0 && (
            <div style={{ fontSize: 14, color: TOKENS.muted, marginBottom: 16 }}>No answers yet — be the first to help out.</div>
          )}
          {selectedAnswers.map((a) => (
            <div key={a.id} style={{ background: TOKENS.panel, border: `1px solid ${TOKENS.panelEdge}`, borderRadius: 6, padding: "12px 14px", marginBottom: 10 }}>
              <div style={{ fontSize: 14.5, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{a.body}</div>
              <div style={{ fontSize: 11.5, color: TOKENS.muted, marginTop: 6 }}>{timeAgo(a.created_at)}</div>
            </div>
          ))}

          <form onSubmit={handleAnswer} style={{ marginTop: 16 }}>
            <textarea
              placeholder="Share what you know..."
              value={answerBody}
              onChange={(e) => setAnswerBody(e.target.value)}
              style={{ ...inputStyle, minHeight: 80, resize: "vertical", fontFamily: "'IBM Plex Sans', sans-serif" }}
            />
            <button
              type="submit"
              disabled={submitting}
              style={{
                marginTop: 8,
                padding: "9px 18px",
                fontFamily: "'Oswald', sans-serif",
                fontWeight: 600,
                fontSize: 13.5,
                letterSpacing: 0.4,
                textTransform: "uppercase",
                background: TOKENS.yellow,
                border: "none",
                borderRadius: 5,
                cursor: submitting ? "default" : "pointer",
                opacity: submitting ? 0.7 : 1,
              }}
            >
              {submitting ? "Posting…" : "Post answer"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // List view
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <div style={{ fontSize: 13, color: TOKENS.muted }}>{questions.length} question{questions.length === 1 ? "" : "s"}</div>
        <button
          onClick={() => setShowAskForm(!showAskForm)}
          style={{
            padding: "8px 16px",
            fontFamily: "'Oswald', sans-serif",
            fontWeight: 600,
            fontSize: 13,
            letterSpacing: 0.4,
            textTransform: "uppercase",
            background: TOKENS.yellow,
            border: "none",
            borderRadius: 5,
            cursor: "pointer",
          }}
        >
          {showAskForm ? "Cancel" : "Ask a question"}
        </button>
      </div>

      {showAskForm && (
        <form
          onSubmit={handleAsk}
          style={{ background: TOKENS.panel, border: `1px solid ${TOKENS.panelEdge}`, borderRadius: 8, padding: 18, marginBottom: 20 }}
        >
          <input
            placeholder="Question title (e.g. 'Best time to check for blocks?')"
            value={askForm.title}
            onChange={(e) => setAskForm({ ...askForm, title: e.target.value })}
            style={{ ...inputStyle, marginBottom: 10 }}
          />
          <textarea
            placeholder="Add any detail that would help someone answer..."
            value={askForm.body}
            onChange={(e) => setAskForm({ ...askForm, body: e.target.value })}
            style={{ ...inputStyle, minHeight: 80, resize: "vertical", marginBottom: 10, fontFamily: "'IBM Plex Sans', sans-serif" }}
          />
          <input
            placeholder="City (optional)"
            value={askForm.city}
            onChange={(e) => setAskForm({ ...askForm, city: e.target.value })}
            style={{ ...inputStyle, marginBottom: 10 }}
          />
          <button
            type="submit"
            disabled={submitting}
            style={{
              padding: "9px 18px",
              fontFamily: "'Oswald', sans-serif",
              fontWeight: 600,
              fontSize: 13.5,
              letterSpacing: 0.4,
              textTransform: "uppercase",
              background: TOKENS.ink,
              color: "#fff",
              border: "none",
              borderRadius: 5,
              cursor: submitting ? "default" : "pointer",
              opacity: submitting ? 0.7 : 1,
            }}
          >
            {submitting ? "Posting…" : "Post question"}
          </button>
          {submitMsg && (
            <div style={{ marginTop: 10, fontSize: 13, color: submitMsg.type === "error" ? TOKENS.red : TOKENS.green }}>{submitMsg.text}</div>
          )}
        </form>
      )}

      {questions.length === 0 ? (
        <div style={{ color: TOKENS.muted, fontSize: 14, padding: "20px 0" }}>No questions yet — be the first to ask.</div>
      ) : (
        questions.map((q) => (
          <button
            key={q.id}
            onClick={() => setSelectedId(q.id)}
            style={{
              display: "block",
              width: "100%",
              textAlign: "left",
              background: TOKENS.panel,
              border: `1px solid ${TOKENS.panelEdge}`,
              borderRadius: 6,
              padding: "12px 16px",
              marginBottom: 8,
              cursor: "pointer",
              fontFamily: "'IBM Plex Sans', sans-serif",
            }}
          >
            <div style={{ fontSize: 15, fontWeight: 600, color: TOKENS.ink, marginBottom: 4 }}>{q.title}</div>
            <div style={{ fontSize: 12, color: TOKENS.muted }}>
              {answerCounts[q.id] || 0} answer{(answerCounts[q.id] || 0) === 1 ? "" : "s"}
              {q.city ? ` · ${q.city}` : ""} · {timeAgo(q.created_at)}
            </div>
          </button>
        ))
      )}
    </div>
  );
}
