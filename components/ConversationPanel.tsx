"use client";

import { useState } from "react";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export function ConversationPanel({ messages = [], onSendMessage }: {
  messages?: ChatMessage[];
  onSendMessage?: (text: string) => void;
  [key: string]: unknown;
}) {
  const [input, setInput] = useState("");
  return <section className="aa-inner p-4">
    <p className="text-xs font-bold uppercase text-primary">Notas del caso</p>
    <div className="mt-3 space-y-2">{messages.map((message) => <p key={message.id} className="text-sm text-muted-foreground">{message.content}</p>)}</div>
    {onSendMessage && <div className="mt-3 flex gap-2"><input value={input} onChange={(event) => setInput(event.target.value)} className="min-w-0 flex-1 rounded-xl border border-[var(--line-soft)] bg-transparent px-3 text-sm" /><button className="aa-btn-secondary" onClick={() => { if (input.trim()) onSendMessage(input.trim()); setInput(""); }}>Añadir</button></div>}
  </section>;
}

export function buildConversationMessages(): ChatMessage[] {
  return [];
}
