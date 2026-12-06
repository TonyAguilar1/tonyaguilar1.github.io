"use client";

import { useState, useEffect, useMemo } from "react";
import { postJson } from "../../lib/api";
import { ANSWERS_FETCH_LIMIT, LIMITS, QUESTIONS_FETCH_LIMIT } from "../../lib/constants";
import { plural, timeAgo } from "../../lib/format";
import { supabase } from "../../lib/supabaseClient";
import { FONTS, inputStyle, TOKENS } from "../../lib/theme";
import { ErrorBanner, MutedNote, SubmitMessage } from "./ui";

/**
 * Anonymous Q&A board: question list, question detail with answers, and the
 * ask/answer forms. Reads come straight from Supabase; writes go through the
 * validated, rate-limited API routes.
 */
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
    try {
      const [questionsResult, answersResult] = await Promise.all([
        supabase.from("qa_questions").select("*").order("created_at", { ascending: false }).limit(QUESTIONS_FETCH_LIMIT),
        supabase.from("qa_answers").select("*").order("created_at", { ascending: true }).limit(ANSWERS_FETCH_LIMIT),
      ]);
      if (questionsResult.error) throw questionsResult.error;
      if (answersResult.error) throw answersResult.error;

      setQuestions(questionsResult.data || []);
      setAnswers(answersResult.data || []);
      setError(null);
    } catch {
      setError("Couldn't load the Q&A board. Make sure migration_002_wiki_qa.sql has been run in Supabase.");
    } finally {
      setLoading(false);
    }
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
    try {
      const { id } = await postJson("/api/questions", {
        title: askForm.title.trim(),
        body: askForm.body.trim(),
        city: askForm.city.trim() || null,
      });
      setAskForm({ title: "", body: "", city: "" });
      setShowAskForm(false);
      await loadAll();
      setSelectedId(id);
    } catch (err) {
      setSubmitMsg({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAnswer(e) {
    e.preventDefault();
    setSubmitMsg(null);
    if (!answerBody.trim()) return;
    setSubmitting(true);
    try {
      await postJson("/api/answers", { questionId: selectedId, body: answerBody.trim() });
      setAnswerBody("");
      await loadAll();
    } catch (err) {
      // Previously a failed answer was dropped silently. Now the user is told.
      setSubmitMsg({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <MutedNote>Loading Q&A board…</MutedNote>;
  if (error) return <ErrorBanner message={error} />;

  // Question detail view
  if (selectedQuestion) {
    return (
      <div style={{ maxWidth: 720 }}>
        <button
          type="button"
          onClick={() => {
            setSelectedId(null);
            setSubmitMsg(null);
          }}
          style={{ background: "none", border: "none", color: TOKENS.blue, fontSize: 13.5, cursor: "pointer", padding: 0, marginBottom: 16, fontWeight: 600 }}
        >
          ← Back to all questions
        </button>
        <h2 style={{ fontFamily: FONTS.display, fontWeight: 700, fontSize: 22, margin: "0 0 6px 0" }}>{selectedQuestion.title}</h2>
        <div style={{ fontSize: 12.5, color: TOKENS.muted, marginBottom: 14 }}>
          {selectedQuestion.city ? `${selectedQuestion.city} · ` : ""}
          {timeAgo(selectedQuestion.created_at)}
        </div>
        <div style={{ fontSize: 15, lineHeight: 1.6, marginBottom: 24, whiteSpace: "pre-wrap" }}>{selectedQuestion.body}</div>

        <div style={{ borderTop: `1.5px solid ${TOKENS.panelEdge}`, paddingTop: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: TOKENS.muted, marginBottom: 12, textTransform: "uppercase", letterSpacing: 0.4 }}>
            {selectedAnswers.length} {plural(selectedAnswers.length, "Answer")}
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
              aria-label="Your answer"
              placeholder="Share what you know..."
              maxLength={LIMITS.qaBodyMaxLength}
              value={answerBody}
              onChange={(e) => setAnswerBody(e.target.value)}
              style={{ ...inputStyle, minHeight: 80, resize: "vertical", fontFamily: FONTS.body }}
            />
            <button
              type="submit"
              disabled={submitting}
              style={{
                marginTop: 8,
                padding: "9px 18px",
                fontFamily: FONTS.display,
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
            <SubmitMessage message={submitMsg} />
          </form>
        </div>
      </div>
    );
  }

  // List view
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <div style={{ fontSize: 13, color: TOKENS.muted }}>{questions.length} {plural(questions.length, "question")}</div>
        <button
          type="button"
          onClick={() => setShowAskForm(!showAskForm)}
          style={{
            padding: "8px 16px",
            fontFamily: FONTS.display,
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
            aria-label="Question title"
            placeholder="Question title (e.g. 'Best time to check for blocks?')"
            maxLength={LIMITS.questionTitleMaxLength}
            value={askForm.title}
            onChange={(e) => setAskForm({ ...askForm, title: e.target.value })}
            style={{ ...inputStyle, marginBottom: 10 }}
          />
          <textarea
            aria-label="Question details"
            placeholder="Add any detail that would help someone answer..."
            maxLength={LIMITS.qaBodyMaxLength}
            value={askForm.body}
            onChange={(e) => setAskForm({ ...askForm, body: e.target.value })}
            style={{ ...inputStyle, minHeight: 80, resize: "vertical", marginBottom: 10, fontFamily: FONTS.body }}
          />
          <input
            aria-label="City (optional)"
            placeholder="City (optional)"
            maxLength={LIMITS.cityMaxLength}
            value={askForm.city}
            onChange={(e) => setAskForm({ ...askForm, city: e.target.value })}
            style={{ ...inputStyle, marginBottom: 10 }}
          />
          <button
            type="submit"
            disabled={submitting}
            style={{
              padding: "9px 18px",
              fontFamily: FONTS.display,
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
          <SubmitMessage message={submitMsg} />
        </form>
      )}

      {questions.length === 0 ? (
        <MutedNote>No questions yet — be the first to ask.</MutedNote>
      ) : (
        questions.map((q) => (
          <button
            key={q.id}
            type="button"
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
              fontFamily: FONTS.body,
            }}
          >
            <div style={{ fontSize: 15, fontWeight: 600, color: TOKENS.ink, marginBottom: 4 }}>{q.title}</div>
            <div style={{ fontSize: 12, color: TOKENS.muted }}>
              {answerCounts[q.id] || 0} {plural(answerCounts[q.id] || 0, "answer")}
              {q.city ? ` · ${q.city}` : ""} · {timeAgo(q.created_at)}
            </div>
          </button>
        ))
      )}
    </div>
  );
}
