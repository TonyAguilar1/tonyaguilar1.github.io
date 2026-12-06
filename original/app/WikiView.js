"use client";

import { useState, useEffect, useMemo } from "react";
import { supabase } from "../lib/supabaseClient";

const TOKENS = {
  ink: "#1C2024",
  paper: "#ECEAE3",
  panel: "#F8F7F2",
  panelEdge: "#D8D5CB",
  yellow: "#F5B700",
  blue: "#2C4A7C",
  muted: "#6B6F73",
};

export default function WikiView() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedSlug, setSelectedSlug] = useState(null);

  useEffect(() => {
    (async () => {
      const { data, error: fetchError } = await supabase
        .from("wiki_articles")
        .select("*")
        .order("category")
        .order("sort_order");

      if (fetchError) {
        setError("Couldn't load the wiki. Make sure migration_002_wiki_qa.sql has been run in Supabase.");
      } else {
        setArticles(data || []);
      }
      setLoading(false);
    })();
  }, []);

  const byCategory = useMemo(() => {
    const grouped = {};
    articles.forEach((a) => {
      grouped[a.category] = grouped[a.category] || [];
      grouped[a.category].push(a);
    });
    return grouped;
  }, [articles]);

  const selected = articles.find((a) => a.slug === selectedSlug);

  if (loading) {
    return <div style={{ color: TOKENS.muted, fontSize: 14, padding: "20px 0" }}>Loading wiki…</div>;
  }

  if (error) {
    return (
      <div style={{ background: "#FDECEA", border: "1px solid #C1443A", color: "#C1443A", padding: "10px 14px", borderRadius: 6, fontSize: 13.5 }}>
        {error}
      </div>
    );
  }

  if (articles.length === 0) {
    return <div style={{ color: TOKENS.muted, fontSize: 14, padding: "20px 0" }}>No wiki articles yet.</div>;
  }

  if (selected) {
    return (
      <div style={{ maxWidth: 720 }}>
        <button
          onClick={() => setSelectedSlug(null)}
          style={{
            background: "none",
            border: "none",
            color: TOKENS.blue,
            fontSize: 13.5,
            cursor: "pointer",
            padding: 0,
            marginBottom: 16,
            fontWeight: 600,
          }}
        >
          ← Back to all articles
        </button>
        <div
          style={{
            fontSize: 11,
            textTransform: "uppercase",
            letterSpacing: 0.6,
            color: TOKENS.blue,
            fontWeight: 700,
            marginBottom: 6,
          }}
        >
          {selected.category}
        </div>
        <h2 style={{ fontFamily: "'Oswald', sans-serif", fontWeight: 700, fontSize: 26, margin: "0 0 16px 0" }}>{selected.title}</h2>
        <div style={{ fontSize: 15, lineHeight: 1.7, color: TOKENS.ink }}>
          {selected.content.split("\n\n").map((para, i) => (
            <p key={i} style={{ marginBottom: 14 }}>
              {para}
            </p>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      {Object.entries(byCategory).map(([category, items]) => (
        <div key={category} style={{ marginBottom: 24 }}>
          <div
            style={{
              fontSize: 11,
              textTransform: "uppercase",
              letterSpacing: 0.6,
              color: TOKENS.muted,
              fontWeight: 700,
              marginBottom: 8,
            }}
          >
            {category}
          </div>
          {items.map((a) => (
            <button
              key={a.slug}
              onClick={() => setSelectedSlug(a.slug)}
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
                fontSize: 15,
                fontWeight: 600,
                color: TOKENS.ink,
              }}
            >
              {a.title}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
