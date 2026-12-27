"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Mic,
  Plus,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { HERO_CARDS, QUICK_PROMPTS } from "@/lib/constants";
import { MessageBubble } from "./MessageBubble";
import type { ChatMessage, StreamStatus } from "@/lib/types";

interface ChatPanelProps {
  messages: ChatMessage[];
  status: StreamStatus;
  busy: boolean;
  soundOn: boolean;
  listening: boolean;
  draft: string;
  onDraftChange: (value: string) => void;
  onSend: (text: string) => void;
  onToggleSound: () => void;
  onToggleMic: () => void;
  onNewChat: () => void;
  onOpenOrders: () => void;
  onOpenMenu: () => void;
}

export function ChatPanel({
  messages,
  status,
  busy,
  soundOn,
  listening,
  draft,
  onDraftChange,
  onSend,
  onToggleSound,
  onToggleMic,
  onNewChat,
  onOpenOrders,
  onOpenMenu,
}: ChatPanelProps) {
  const feedRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [showScrollBtn, setShowScrollBtn] = useState(false);

  const scrollToBottom = (smooth = false) => {
    const el = feedRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth ? "smooth" : "auto",
    });
  };

  useEffect(() => {
    scrollToBottom(false);
  }, [messages]);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 108)}px`;
  }, [draft]);

  const handleScroll = () => {
    const el = feedRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBtn(distance > 120);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!draft.trim() || busy) return;
    onSend(draft);
  };

  return (
    <section className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-white sm:rounded-[23px] sm:border sm:border-[#ece7e1] sm:shadow-[0_3px_9px_rgba(83,49,9,0.02),0_1px_2px_rgba(83,49,9,0.015)]">
      {/* Chat header */}
      <div className="flex min-h-[58px] shrink-0 items-center gap-2.5 border-b border-[#f0ece8] px-4 sm:min-h-[68px] sm:px-6">
        <div className="grid h-8 w-8 place-items-center rounded-xl bg-[#fff0e6] text-[#fa581b] sm:h-9 sm:w-9">
          <Sparkles className="h-[19px] w-[19px] fill-[#ff631e]" />
        </div>
        <h2 className="font-display text-[19px] font-bold tracking-tight sm:text-[21px]">
          Genie
        </h2>
        <span
          id="status"
          className={`hidden items-center gap-1.5 text-[13px] text-[#76716d] sm:inline-flex ${
            status === "Online" ? "text-[#586a5e]" : ""
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              status === "Online"
                ? "bg-[#28b66b] shadow-[0_0_0_3px_#eaf9f0]"
                : status === "Expired"
                  ? "bg-red-400"
                  : "animate-pulse bg-[#ddd]"
            }`}
          />
          {status}
        </span>
        <div className="flex-1" />
        <button
          id="audio"
          type="button"
          onClick={onToggleSound}
          title={soundOn ? "Mute voice replies" : "Read replies aloud"}
          aria-label="Read replies aloud"
          className={`inline-flex h-9 w-9 items-center justify-center rounded-xl transition hover:bg-[#f8f5f1] ${
            soundOn ? "bg-[#fff2ea] text-[#fa581b]" : "text-[#756f6a]"
          }`}
        >
          {soundOn ? (
            <Volume2 className="h-[19px] w-[19px]" />
          ) : (
            <VolumeX className="h-[19px] w-[19px]" />
          )}
        </button>
        <button
          type="button"
          onClick={onNewChat}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#e7e3df] bg-white px-3 py-2 text-[13.5px] font-semibold text-[#272421] shadow-[0_1px_3px_rgba(39,19,3,0.03)] transition hover:bg-[#faf8f5] active:scale-[0.97]"
        >
          <Plus className="h-4 w-4" />
          <span>New chat</span>
        </button>
      </div>

      {/* Scrollable Feed */}
      <div
        id="feed"
        ref={feedRef}
        onScroll={handleScroll}
        className="thin-scroll relative flex flex-1 flex-col overflow-y-auto"
      >
        {messages.length === 0 ? (
          <div
            id="welcome"
            className="m-auto w-full px-4 py-5 text-center sm:px-8 sm:py-6"
            style={{
              background:
                "radial-gradient(ellipse closest-side at 50% 34%, #fff6ee99, transparent)",
            }}
          >
            <img
              src="/genie.webp"
              alt="Genie the robot chef"
              className="mx-auto mb-2.5 block w-[124px] mix-blend-multiply sm:mb-3 sm:w-[148px] lg:w-[158px]"
            />
            <h1 className="font-display text-[28px] leading-[1.1] font-bold tracking-[-0.028em] text-[#272421] sm:text-[38px] lg:text-[44px]">
              What are you{" "}
              <em className="not-italic text-[#fa581b]">craving?</em>
            </h1>
            <p className="mx-auto mt-2 max-w-md text-[14px] leading-relaxed text-[#76716d] sm:text-[15.5px]">
              Tell me what you’re in the mood for, in English or Hinglish, or
              try one of these.
            </p>

            {/* Hero suggestion cards */}
            <div className="mx-auto mt-5 grid w-full max-w-[680px] grid-cols-3 gap-2.5 sm:mt-6 sm:gap-4">
              {HERO_CARDS.map((card) => (
                <button
                  key={card.title}
                  type="button"
                  onClick={() => onSend(card.query)}
                  className="group flex flex-col overflow-hidden rounded-[14px] border border-[#ece7e1] bg-white text-left shadow-[0_4px_12px_rgba(57,35,6,0.04)] transition duration-200 hover:-translate-y-1 hover:border-[#ffba96] hover:shadow-[0_8px_24px_rgba(57,35,6,0.09)] active:scale-[0.98] sm:rounded-[17px]"
                >
                  <span
                    className="hero-food-sprite block h-[80px] w-full sm:h-[108px] lg:h-[118px]"
                    style={{ backgroundPosition: card.bgPosition }}
                  />
                  <div className="flex w-full flex-1 items-center justify-center gap-1 px-1.5 py-2 sm:justify-between sm:px-3.5 sm:py-2.5">
                    <div className="min-w-0 text-center sm:text-left">
                      <strong className="block text-[11.5px] leading-tight font-bold tracking-tight text-[#272421] sm:truncate sm:text-[15px]">
                        {card.title}
                      </strong>
                      <span className="hidden truncate text-[11.5px] text-[#76716d] sm:block">
                        {card.subtitle}
                      </span>
                    </div>
                    <ArrowUpRight className="hidden h-4 w-4 shrink-0 text-[#85807c] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#fa581b] sm:block" />
                  </div>
                </button>
              ))}
            </div>

            {/* Quick prompt chips + mobile browse shortcut */}
            <div className="mx-auto mt-3.5 flex max-w-[680px] flex-wrap items-center justify-center gap-2 sm:mt-4">
              {QUICK_PROMPTS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => onSend(chip.query)}
                  className="rounded-full border border-[#ebe4dc] bg-[#fffdfb] px-3 py-1.5 text-[12px] font-medium text-[#5c5650] transition hover:border-[#ffbe97] hover:bg-[#fff4ec] hover:text-[#d94d14] active:scale-[0.97] sm:px-3.5 sm:text-[12.5px]"
                >
                  {chip.label}
                </button>
              ))}
              <button
                type="button"
                onClick={onOpenMenu}
                className="inline-flex items-center gap-1 rounded-full border border-[#ffbe97] bg-[#fff4ec] px-3 py-1.5 text-[12px] font-semibold text-[#d94d14] transition hover:bg-[#ffe9da] active:scale-[0.97] sm:hidden"
              >
                Browse safe menu
              </button>
            </div>
          </div>
        ) : (
          <div
            id="conversation"
            aria-live="polite"
            className="mx-auto w-full max-w-[820px] px-4 py-5 sm:px-6 sm:py-6"
          >
            {messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                onQuickSend={onSend}
                onOpenOrders={onOpenOrders}
              />
            ))}
          </div>
        )}
      </div>

      {/* Floating scroll-to-bottom button */}
      {showScrollBtn ? (
        <button
          type="button"
          onClick={() => scrollToBottom(true)}
          aria-label="Scroll to latest message"
          className="absolute right-4 bottom-[112px] z-10 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#e7e2db] bg-white text-[#272421] shadow-md transition hover:bg-[#faf8f5] sm:right-6 sm:bottom-[120px]"
        >
          <ArrowDown className="h-4 w-4" />
        </button>
      ) : null}

      {/* Composer Footer */}
      <footer className="shrink-0 bg-white px-3 pt-2 pb-[max(12px,env(safe-area-inset-bottom))] sm:px-6 sm:pb-4">
        <form
          id="composer"
          onSubmit={handleSubmit}
          className="mx-auto flex max-w-[820px] items-end gap-2 rounded-[18px] border-[1.5px] border-[#e3dcd5] bg-white px-3.5 py-2 shadow-[0_4px_15px_rgba(69,41,8,0.04)] transition focus-within:border-[#ffa076] focus-within:shadow-[0_0_0_3px_#fff3ec] sm:rounded-[20px] sm:px-4 sm:py-2.5"
        >
          <textarea
            ref={textareaRef}
            aria-label="Message Genie"
            placeholder="Tell Genie what you’d like..."
            rows={1}
            maxLength={750}
            required
            value={draft}
            onChange={(e) => onDraftChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            className="max-h-[108px] min-w-0 flex-1 resize-none border-0 bg-transparent py-1.5 text-[15px] leading-relaxed text-[#272421] placeholder:text-[#938e89] focus:outline-none sm:text-[15.5px]"
          />

          <button
            id="mic"
            type="button"
            onClick={onToggleMic}
            aria-label="Voice input"
            title={listening ? "Stop listening" : "Voice input"}
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition hover:bg-[#f8f5f1] ${
              listening
                ? "animate-mic-pulse bg-[#fff0e6] text-[#fa581b]"
                : "text-[#756f6a]"
            }`}
          >
            <Mic className="h-[20px] w-[20px]" />
          </button>

          <button
            id="send"
            type="submit"
            disabled={busy || !draft.trim()}
            aria-label="Send message"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-[#fa581b] text-white shadow-sm transition hover:bg-[#e2490b] active:scale-[0.95] disabled:cursor-not-allowed disabled:opacity-45 sm:h-[42px] sm:w-[42px] sm:rounded-[14px]"
          >
            <ArrowUp className="h-[22px] w-[22px]" strokeWidth={2.4} />
          </button>
        </form>

        <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[12px] text-[#85807c] sm:text-[12.5px]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#28b66b]" />
          <span>Genie always asks before placing an order</span>
        </div>
      </footer>
    </section>
  );
}
