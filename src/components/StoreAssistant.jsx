import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { MessageCircle, X, Send, Sparkles } from "lucide-react";
import axios from "axios";
import { apiUrl, getAuthHeaders, getAuthToken } from "../utils/api";

const SUGGESTIONS = ["Show me gold rings", "What jewellery is available?", "Track my order"];

export default function StoreAssistant() {
  const location = useLocation();
  const token = getAuthToken();
  return <AssistantSession key={token || "guest"} token={token} pathname={location.pathname} />;
}

function AssistantSession({ token, pathname }) {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const request = useRef(null);
  const bottom = useRef(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { if (open) bottom.current?.scrollIntoView({ block: "nearest" }); }, [messages, busy, open]);
  useEffect(() => {
    if (!open) return;
    const keydown = (event) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [open]);
  async function ask(text) {
    const value = text.trim();
    if (!value || busy) return;
    const controller = new AbortController();
    request.current = controller;
    const previousQuestion = messages.findLast((message) => message.role === "user")?.text;
    setMessages((old) => [...old, { role: "user", text: value }]);
    setQuestion(""); setBusy(true);
    try {
      const response = token
        ? await axios.post(apiUrl("/api/assistant/chat"), { question: value, previousQuestion }, { headers: getAuthHeaders(token), signal: controller.signal })
        : await axios.get(apiUrl("/api/products/assistant"), { params: { question: value, previousQuestion }, signal: controller.signal });
      if (!controller.signal.aborted) setMessages((old) => [...old, { role: "assistant", ...response.data }]);
    } catch {
      if (!controller.signal.aborted) setMessages((old) => [...old, { role: "assistant", text: "The assistant is unavailable right now. Please try again or visit Collections or My orders." }]);
    } finally { if (!controller.signal.aborted) setBusy(false); }
  }
  if (!['/', '/products', '/orders', '/cart'].includes(pathname)) return null;
  return <div className="assistant-widget">
    {open && <section className="assistant-panel" role="dialog" aria-label="Luxora shopping assistant">
      <header><span className="assistant-icon"><Sparkles size={20} /></span><div><strong>Luxora assistant</strong><p>Products and order help</p></div>
        <button type="button" aria-label="Close assistant" onClick={() => setOpen(false)}><X size={19} /></button></header>
      <div className="assistant-messages" aria-live="polite">
        <p className="assistant-bubble">Hello! Ask me about jewellery, prices or your order status.</p>
        {messages.length === 0 && <div className="assistant-suggestions">{SUGGESTIONS.map((text) => <button key={text} onClick={() => ask(text)}>{text}</button>)}</div>}
        {messages.map((message, index) => <div key={index} className={`assistant-message ${message.role}`}>
          <p className="assistant-bubble">{message.text || message.answer}</p>
          {message.role === "assistant" && message.aiGenerated === false && <small>Store data · standard response</small>}
          {message.products?.slice(0, 4).map((product) => <Link key={product.id} className="assistant-result"
            to={`/products?search=${encodeURIComponent(product.name)}`} onClick={() => setOpen(false)}>
            <strong>{product.name}</strong><span>{product.price != null ? `₹${Number(product.price).toLocaleString("en-IN")}` : "Price unavailable"} · {product.stock > 0 ? "In stock" : "Out of stock"}</span>
          </Link>)}
          {message.orders?.map((order) => <Link key={order.id} to="/orders" className="assistant-result" onClick={() => setOpen(false)}>
            <strong>Order #{order.id}</strong><span>{order.status.replaceAll("_", " ")}</span></Link>)}
        </div>)}
        {busy && <p className="assistant-bubble">Looking up store information…</p>}
        <div ref={bottom} />
      </div>
      <form onSubmit={(event) => { event.preventDefault(); ask(question); }}>
        <input aria-label="Ask the assistant" maxLength={500} value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask a question…" />
        <button type="submit" aria-label="Send question" disabled={busy || !question.trim()}><Send size={18} /></button>
      </form>
      <p className="assistant-disclaimer">Questions may be sent to the AI provider. Avoid sharing payment or personal details.</p>
    </section>}
    <button type="button" className="assistant-launcher" aria-expanded={open} aria-label={open ? "Close assistant" : "Open Luxora assistant"}
      onClick={() => setOpen(!open)}>{open ? <X size={22} /> : <><MessageCircle size={21} /><span>Ask Luxora</span></>}</button>
  </div>;
}
