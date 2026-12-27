"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ShoppingBag } from "lucide-react";
import {
  clientApi,
  fetchEventsStream,
  streamChat,
  type ApiError,
} from "@/lib/client-api";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import type {
  CartSnapshot,
  ChatMessage,
  Dish,
  GroupDish,
  OrderSnapshot,
  Profile,
  StateEventPayload,
  StreamStatus,
} from "@/lib/types";
import { Header } from "./Header";
import { ChatPanel } from "./ChatPanel";
import { CartPanel } from "./CartPanel";
import { PreferencesCard } from "./PreferencesCard";
import { Modal } from "./Modal";
import { PreferencesModal } from "./PreferencesModal";
import { AccountModal } from "./AccountModal";
import { AuthModal } from "./AuthModal";
import { OrdersModal } from "./OrdersModal";
import { GroupJoinModal, GroupShareModal } from "./GroupModal";
import { MenuDrawer } from "./MenuDrawer";
import { Toast } from "./Toast";

type ActiveModal =
  | { type: "none" }
  | { type: "prefs" }
  | { type: "account" }
  | { type: "login" }
  | { type: "signup" }
  | { type: "orders" }
  | { type: "menu" }
  | { type: "group-share" }
  | { type: "group-join"; key: string; city: string; dishes: GroupDish[]; added: string | null }
  | { type: "confirm-reset" }
  | { type: "confirm-cancel"; order: OrderSnapshot };

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface SpeechRecognitionLike {
  lang: string;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function makeId() {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function TwiggyApp() {
  const [token, setToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [cart, setCart] = useState<CartSnapshot | null>(null);
  const [orders, setOrders] = useState<OrderSnapshot[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<StreamStatus>("Connecting");
  const [soundOn, setSoundOn] = useState(false);
  const [listening, setListening] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [modal, setModal] = useState<ActiveModal>({ type: "none" });
  const [modalError, setModalError] = useState<string | null>(null);
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    tone: "default" | "success" | "error";
  } | null>(null);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sttRef = useRef<SpeechRecognitionLike | null>(null);
  const cartRef = useRef<CartSnapshot | null>(null);
  const ordersRef = useRef<OrderSnapshot[]>([]);
  const busyRef = useRef(false);
  const soundRef = useRef(false);
  const modalOpenRef = useRef(false);

  cartRef.current = cart;
  ordersRef.current = orders;
  busyRef.current = busy;
  soundRef.current = soundOn;
  modalOpenRef.current = modal.type !== "none";

  const showToast = useCallback(
    (message: string, tone: "default" | "success" | "error" = "default") => {
      if (modalOpenRef.current && tone !== "success") {
        setModalError(message);
        return;
      }
      setToast({ message, tone });
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setToast(null), 4200);
    },
    [],
  );

  const openModal = useCallback((next: ActiveModal) => {
    setModalError(null);
    setModal(next);
  }, []);

  const closeModal = useCallback(() => {
    setModalError(null);
    setModal({ type: "none" });
  }, []);

  const speak = useCallback((text: string) => {
    if (
      soundRef.current &&
      typeof window !== "undefined" &&
      "speechSynthesis" in window
    ) {
      window.speechSynthesis.cancel();
      const msg = new SpeechSynthesisUtterance(text);
      msg.lang = "en-IN";
      window.speechSynthesis.speak(msg);
    }
  }, []);

  const dismissChatActions = useCallback(() => {
    setMessages((prev) =>
      prev.some((m) => m.result && !m.actionsDismissed)
        ? prev.map((m) =>
            m.result && !m.actionsDismissed
              ? { ...m, actionsDismissed: true }
              : m,
          )
        : prev,
    );
  }, []);

  // Load initial group hash helper
  const loadGroupJoin = useCallback(
    async (activeToken: string, key: string, query: string) => {
      const data = await clientApi.joinGroup(activeToken, { key, query });
      openModal({
        type: "group-join",
        key,
        city: data.city ?? "",
        dishes: data.dishes ?? [],
        added: null,
      });
    },
    [openModal],
  );

  // Bootstrap session + profile + cart
  useEffect(() => {
    let cancelled = false;
    async function boot() {
      const hashGroupKey =
        window.location.hash.match(/^#group=([\w-]{32})$/)?.[1] ?? null;

      try {
        let activeToken = window.localStorage.getItem("twiggy");
        if (!activeToken) {
          const guest = await clientApi.createGuestToken();
          activeToken = guest.token;
          window.localStorage.setItem("twiggy", activeToken);
        }

        let profResp: { email: string | null; profile: Profile };
        try {
          profResp = await clientApi.getProfile(activeToken);
        } catch (err) {
          if ((err as ApiError).status === 401) {
            window.localStorage.removeItem("twiggy");
            const guest = await clientApi.createGuestToken();
            activeToken = guest.token;
            window.localStorage.setItem("twiggy", activeToken);
            profResp = await clientApi.getProfile(activeToken);
          } else {
            throw err;
          }
        }

        const initialCart = await clientApi.viewCart(activeToken);
        if (cancelled) return;

        setToken(activeToken);
        setProfile(profResp.profile);
        setEmail(profResp.email);
        setCart(initialCart);

        if (hashGroupKey) {
          window.history.replaceState({}, "", window.location.pathname);
          await loadGroupJoin(activeToken, hashGroupKey, "");
        }
      } catch (e) {
        if (!cancelled) {
          showToast(
            e instanceof Error ? e.message : "Failed to connect to Twiggy",
            "error",
          );
        }
      }
    }

    boot();
    return () => {
      cancelled = true;
    };
  }, [loadGroupJoin, showToast]);

  // SSE live state stream (cart & order tracking)
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();

    async function watch() {
      while (!controller.signal.aborted) {
        try {
          setStatus("Online");
          await fetchEventsStream(
            token!,
            controller.signal,
            (next: StateEventPayload) => {
              const prevOrders = ordersRef.current;
              const prevCart = cartRef.current;

              if (prevCart && prevCart.revision !== next.cart.revision) {
                const countOf = (c: CartSnapshot) =>
                  c.items.reduce((n, i) => n + i.quantity, 0);
                if (!busyRef.current && countOf(next.cart) > countOf(prevCart)) {
                  showToast(
                    "Your cart was updated. Review it before checkout.",
                  );
                  dismissChatActions();
                }
              }

              setOrders(next.orders);
              if (!prevCart || prevCart.revision !== next.cart.revision) {
                setCart(next.cart);
              }

              const newTracking: ChatMessage[] = [];
              for (const o of next.orders) {
                const prev = prevOrders.find((x) => x.order_id === o.order_id);
                if (prev && o.status !== prev.status) {
                  const text = `${o.items[0]?.restaurant_name ?? "Your order"} · ${ORDER_STATUS_LABELS[o.status]}`;
                  newTracking.push({
                    id: makeId(),
                    role: "tracking",
                    text,
                    status: o.status,
                    createdAt: Date.now(),
                  });
                  speak(text);
                }
              }
              if (newTracking.length > 0) {
                setMessages((prev) => [...prev, ...newTracking]);
              }
            },
          );
          await new Promise((r) => setTimeout(r, 300));
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") return;
          if ((err as ApiError).status === 401) {
            setStatus("Expired");
            showToast("Session expired. Sign in again.", "error");
            return;
          }
          if (!controller.signal.aborted) {
            setStatus("Reconnecting");
            await new Promise((r) => setTimeout(r, 2200));
          }
        }
      }
    }

    watch();
    return () => {
      controller.abort();
    };
  }, [token, dismissChatActions, showToast, speak]);

  // Send message to Genie (SSE streaming)
  const handleSend = useCallback(
    async (rawText: string) => {
      const msg = rawText.trim();
      if (!msg || busyRef.current || !token) return;

      setBusy(true);
      setDraft("");
      setCartOpen(false);
      dismissChatActions();

      const userMsgId = makeId();
      const assistantMsgId = makeId();

      setMessages((prev) => [
        ...prev,
        { id: userMsgId, role: "user", text: msg, createdAt: Date.now() },
        {
          id: assistantMsgId,
          role: "assistant",
          text: "",
          tools: [],
          streaming: true,
          createdAt: Date.now(),
        },
      ]);

      try {
        await streamChat(token, msg, {
          onTool: (tool) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, tools: [...(m.tools ?? []), tool] }
                  : m,
              ),
            );
          },
          onText: (chunk) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, text: m.text + chunk }
                  : m,
              ),
            );
          },
          onDone: (result) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, text: result.text, result, streaming: false }
                  : m,
              ),
            );
            speak(result.text);
          },
          onError: (errText) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, text: errText, streaming: false }
                  : m,
              ),
            );
          },
        });
        const latestCart = await clientApi.viewCart(token);
        setCart(latestCart);
      } catch (e) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  text:
                    e instanceof Error ? e.message : "Something went wrong.",
                  streaming: false,
                }
              : m,
          ),
        );
      } finally {
        setBusy(false);
      }
    },
    [token, dismissChatActions, speak],
  );

  // Optimistic cart quantity updates
  const handleUpdateQty = useCallback(
    async (dishId: string, nextQty: number) => {
      if (!token || !cart || busyRef.current) return;
      const previous = cart;

      // Optimistic update for snappy responsiveness
      const optimisticItems = previous.items
        .map((i) =>
          i.id === dishId
            ? { ...i, quantity: nextQty, subtotal: i.price * nextQty }
            : i,
        )
        .filter((i) => i.quantity > 0);
      const optimisticTotal = optimisticItems.reduce(
        (n, i) => n + i.subtotal,
        0,
      );
      setCart({
        ...previous,
        items: optimisticItems,
        total: optimisticTotal,
        over_budget: profile ? optimisticTotal > profile.budget : false,
        requires_extra_confirmation:
          optimisticTotal > 2000 ||
          (profile ? optimisticTotal > profile.budget : false),
      });

      try {
        const updated = await clientApi.addToCart(token, {
          mode: "set",
          dish_id: dishId,
          quantity: Math.max(0, nextQty),
          revision: previous.revision,
        });
        setCart(updated);
        dismissChatActions();
      } catch (e) {
        setCart(previous);
        showToast(
          e instanceof Error ? e.message : "Could not update cart",
          "error",
        );
      }
    },
    [token, cart, profile, dismissChatActions, showToast],
  );

  const handleAddDishFromMenu = useCallback(
    async (dish: Dish, restaurantName: string) => {
      if (!token || !cart) return;
      try {
        const updated = await clientApi.addToCart(token, {
          mode: "add",
          dish_id: dish.id,
          quantity: 1,
          revision: cart.revision,
        });
        setCart(updated);
        dismissChatActions();
        showToast(`Added ${dish.name} from ${restaurantName}`, "success");
      } catch (e) {
        showToast(
          e instanceof Error ? e.message : "Could not add item",
          "error",
        );
      }
    },
    [token, cart, dismissChatActions, showToast],
  );

  const handleClearCart = useCallback(async () => {
    if (!token || !cart || busyRef.current) return;
    try {
      const updated = await clientApi.addToCart(token, {
        mode: "clear",
        revision: cart.revision,
      });
      setCart(updated);
      dismissChatActions();
      showToast("Cart cleared");
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Failed to clear cart", "error");
    }
  }, [token, cart, dismissChatActions, showToast]);

  const handleNewChat = useCallback(async () => {
    if (!token) return;
    if (busyRef.current) {
      showToast("Please wait for Genie to finish.");
      return;
    }
    if (cart && cart.items.length > 0) {
      openModal({ type: "confirm-reset" });
      return;
    }
    try {
      await clientApi.resetChat(token);
      setMessages([]);
      setDraft("");
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Could not reset chat", "error");
    }
  }, [token, cart, openModal, showToast]);

  const handleConfirmReset = useCallback(async () => {
    if (!token || !cart) return;
    try {
      const cleared = await clientApi.addToCart(token, {
        mode: "clear",
        revision: cart.revision,
      });
      setCart(cleared);
      await clientApi.resetChat(token);
      setMessages([]);
      setDraft("");
      closeModal();
      showToast("Started a new chat");
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Could not reset", "error");
    }
  }, [token, cart, closeModal, showToast]);

  const handleToggleSound = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      showToast("Reading aloud isn’t available in this browser.");
      return;
    }
    setSoundOn((prev) => {
      const next = !prev;
      if (next) {
        window.speechSynthesis.cancel();
        const msg = new SpeechSynthesisUtterance("Voice replies on");
        msg.lang = "en-IN";
        window.speechSynthesis.speak(msg);
      } else {
        window.speechSynthesis.cancel();
      }
      return next;
    });
  }, [showToast]);

  const handleToggleMic = useCallback(() => {
    if (typeof window === "undefined") return;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Recognition) {
      showToast(
        "Voice input needs a browser with speech recognition, such as Chrome.",
      );
      return;
    }
    if (sttRef.current) {
      sttRef.current.stop();
      return;
    }
    const recognition = new Recognition();
    recognition.lang = "en-IN";
    recognition.onresult = (e) => {
      const transcript = e.results[0]?.[0]?.transcript;
      if (transcript) setDraft(transcript);
    };
    recognition.onerror = (e) => {
      showToast(`Microphone unavailable (${e.error}). You can still type.`);
    };
    recognition.onend = () => {
      setListening(false);
      sttRef.current = null;
    };
    sttRef.current = recognition;
    setListening(true);
    recognition.start();
  }, [showToast]);

  const handleOpenOrders = useCallback(async () => {
    if (!token) return;
    try {
      const list = await clientApi.getOrders(token);
      setOrders(list);
      openModal({ type: "orders" });
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Could not load orders", "error");
    }
  }, [token, openModal, showToast]);

  const cartCount = cart?.items.reduce((n, i) => n + i.quantity, 0) ?? 0;

  const modalTitle =
    modal.type === "prefs"
      ? "Your preferences"
      : modal.type === "account"
        ? "My account"
        : modal.type === "login"
          ? "Log in"
          : modal.type === "signup"
            ? "Sign up"
            : modal.type === "orders"
              ? "My orders"
              : modal.type === "menu"
                ? "Browse safe menu"
                : modal.type === "group-share"
                  ? inviteLink
                    ? "Group order"
                    : "Start a group order"
                  : modal.type === "group-join"
                    ? `Group order · ${modal.city}`
                    : modal.type === "confirm-reset"
                      ? "Start a new chat?"
                      : modal.type === "confirm-cancel"
                        ? "Cancel this order?"
                        : "";

  return (
    <div className="flex min-h-dvh flex-col bg-[#faf8f5]">
      <Header
        city={profile?.city ?? "Bengaluru"}
        email={email}
        cartCount={cartCount}
        onOpenPrefs={() => {
          if (!profile) return showToast("Connecting to Twiggy…");
          openModal({ type: "prefs" });
        }}
        onOpenGroup={() => {
          if (!profile) return showToast("Connecting to Twiggy…");
          setInviteLink(null);
          openModal({ type: "group-share" });
        }}
        onOpenOrders={() => {
          if (!profile) return showToast("Connecting to Twiggy…");
          void handleOpenOrders();
        }}
        onOpenCart={() => setCartOpen(true)}
        onOpenAccount={() => {
          if (!profile) return showToast("Connecting to Twiggy…");
          openModal({ type: "account" });
        }}
        onOpenMenu={() => {
          if (!profile) return showToast("Connecting to Twiggy…");
          openModal({ type: "menu" });
        }}
      />

      {/* Main Responsive Layout */}
      <main className="mx-auto grid w-full max-w-[1460px] flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)] gap-5 sm:w-[94%] sm:py-4 lg:h-[calc(100dvh-77px)] lg:max-h-[1080px] lg:min-h-[580px] lg:grid-cols-[minmax(0,1fr)_clamp(320px,26vw,388px)] lg:overflow-hidden lg:gap-6 lg:py-5">
        <ChatPanel
          messages={messages}
          status={status}
          busy={busy}
          soundOn={soundOn}
          listening={listening}
          draft={draft}
          onDraftChange={setDraft}
          onSend={handleSend}
          onToggleSound={handleToggleSound}
          onToggleMic={handleToggleMic}
          onNewChat={handleNewChat}
          onOpenOrders={handleOpenOrders}
          onOpenMenu={() => {
            if (!profile) return showToast("Connecting to Twiggy…");
            openModal({ type: "menu" });
          }}
        />

        {/* Responsive Sidebar (desktop sticky column, mobile/tablet slide-over drawer) */}
        <div
          className={
            cartOpen
              ? "fixed inset-0 z-30 flex justify-end bg-[#231605]/35 backdrop-blur-[3px] lg:static lg:z-auto lg:flex lg:min-h-0 lg:bg-transparent lg:backdrop-blur-none"
              : "hidden min-h-0 flex-col lg:flex"
          }
          onMouseDown={(e) => {
            if (cartOpen && e.target === e.currentTarget) setCartOpen(false);
          }}
        >
          <aside
            className={
              cartOpen
                ? "animate-drawer-in flex h-full w-full max-w-[400px] flex-col gap-4 overflow-y-auto bg-[#faf8f5] p-3.5 shadow-2xl lg:h-auto lg:w-full lg:max-w-none lg:animate-none lg:gap-5 lg:overflow-visible lg:bg-transparent lg:p-0 lg:shadow-none"
                : "flex min-h-0 flex-1 flex-col gap-5"
            }
          >
            <CartPanel
              cart={cart}
              profile={profile}
              busy={busy}
              onUpdateQty={handleUpdateQty}
              onReviewOrder={() => {
                setCartOpen(false);
                void handleSend("Preview order");
              }}
              onClearCart={handleClearCart}
              onClose={cartOpen ? () => setCartOpen(false) : undefined}
            />
            <PreferencesCard
              profile={profile}
              onEdit={() => {
                if (!profile) return showToast("Connecting to Twiggy…");
                setCartOpen(false);
                openModal({ type: "prefs" });
              }}
            />
          </aside>
        </div>
      </main>

      {/* Mobile/Tablet Floating Quick Cart Pill when items > 0 and drawer closed */}
      {cartCount > 0 && !cartOpen ? (
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="animate-msg-in fixed right-4 bottom-[98px] z-20 inline-flex items-center gap-2 rounded-full bg-[#272421] px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-black/20 transition hover:bg-[#3a3632] active:scale-[0.97] lg:hidden"
        >
          <ShoppingBag className="h-4 w-4 text-[#ff8b5c]" />
          <span>
            {cartCount} · ₹{cart?.total ?? 0}
          </span>
        </button>
      ) : null}

      {/* Unified Accessible Modal */}
      <Modal
        open={modal.type !== "none"}
        title={modalTitle}
        onClose={closeModal}
        error={modalError}
        wide={modal.type === "menu"}
      >
        {modal.type === "prefs" && profile ? (
          <PreferencesModal
            profile={profile}
            onSave={async (data) => {
              if (!token) return;
              try {
                const res = await clientApi.updateProfile(token, data);
                setProfile(res.profile);
                setCart(await clientApi.viewCart(token));
                closeModal();
                dismissChatActions();
                showToast("Preferences saved", "success");
              } catch (e) {
                setModalError(
                  e instanceof Error ? e.message : "Could not save preferences",
                );
              }
            }}
          />
        ) : null}

        {modal.type === "account" ? (
          <AccountModal
            email={email}
            onLogin={() => openModal({ type: "login" })}
            onSignup={() => openModal({ type: "signup" })}
            onOpenPrefs={() => openModal({ type: "prefs" })}
            onLogout={async () => {
              if (!token) return;
              try {
                await clientApi.logout(token);
                window.localStorage.removeItem("twiggy");
                window.location.reload();
              } catch (e) {
                setModalError(
                  e instanceof Error ? e.message : "Logout failed",
                );
              }
            }}
          />
        ) : null}

        {modal.type === "login" || modal.type === "signup" ? (
          <AuthModal
            kind={modal.type}
            onSubmit={async (authEmail, password) => {
              try {
                const res = await clientApi.auth(modal.type as "login" | "signup", {
                  email: authEmail,
                  password,
                  ...(modal.type === "signup" && profile ? { profile } : {}),
                });
                window.localStorage.setItem("twiggy", res.token);
                window.location.reload();
              } catch (e) {
                setModalError(
                  e instanceof Error ? e.message : "Authentication failed",
                );
              }
            }}
          />
        ) : null}

        {modal.type === "orders" ? (
          <OrdersModal
            orders={orders}
            onCancelRequest={(order) =>
              openModal({ type: "confirm-cancel", order })
            }
          />
        ) : null}

        {modal.type === "menu" && token && profile ? (
          <MenuDrawer
            token={token}
            profile={profile}
            onAddDish={handleAddDishFromMenu}
            onError={(msg) => setModalError(msg)}
          />
        ) : null}

        {modal.type === "group-share" && profile ? (
          <GroupShareModal
            city={profile.city}
            inviteLink={inviteLink}
            onCreateInvite={async () => {
              if (!token) return;
              try {
                const inv = await clientApi.createGroup(token);
                setInviteLink(`${window.location.origin}/#group=${inv.key}`);
              } catch (e) {
                setModalError(
                  e instanceof Error ? e.message : "Failed to create invite",
                );
              }
            }}
            onStopGroup={async () => {
              if (!token) return;
              try {
                await clientApi.stopGroup(token);
                setInviteLink(null);
                closeModal();
                showToast("Group link disabled");
              } catch (e) {
                setModalError(
                  e instanceof Error ? e.message : "Failed to stop group",
                );
              }
            }}
            onToast={(msg) => showToast(msg)}
          />
        ) : null}

        {modal.type === "group-join" ? (
          <GroupJoinModal
            city={modal.city}
            dishes={modal.dishes}
            addedMessage={modal.added}
            onSearch={async (query) => {
              if (!token) return;
              try {
                const data = await clientApi.joinGroup(token, {
                  key: modal.key,
                  query,
                });
                setModal({
                  ...modal,
                  city: data.city ?? modal.city,
                  dishes: data.dishes ?? [],
                });
              } catch (e) {
                setModalError(
                  e instanceof Error ? e.message : "Search failed",
                );
              }
            }}
            onAddDish={async (dishId) => {
              if (!token) return;
              try {
                const r = await clientApi.joinGroup(token, {
                  key: modal.key,
                  dish_id: dishId,
                });
                setModal((prev) =>
                  prev.type === "group-join"
                    ? {
                        ...prev,
                        added: `${r.added?.name ?? "Dish"} added to the host’s cart.`,
                      }
                    : prev,
                );
              } catch (e) {
                setModalError(
                  e instanceof Error ? e.message : "Could not add dish",
                );
                throw e;
              }
            }}
          />
        ) : null}

        {modal.type === "confirm-reset" ? (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-[#76716d]">
              This clears your cart and chat. Your orders and preferences will
              be saved.
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-xl border border-[#e7e3df] bg-white px-4 py-2.5 text-sm font-semibold text-[#272421] hover:bg-[#f8f5f1]"
              >
                Keep chat
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="rounded-xl bg-[#fa581b] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#e2490b]"
              >
                Clear and start
              </button>
            </div>
          </div>
        ) : null}

        {modal.type === "confirm-cancel" ? (
          <div className="space-y-4">
            <p className="text-sm text-[#76716d]">
              {modal.order.items[0]?.name ?? "This order"} · ₹
              {modal.order.total}
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-xl border border-[#e7e3df] bg-white px-4 py-2.5 text-sm font-semibold text-[#272421] hover:bg-[#f8f5f1]"
              >
                Keep order
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!token) return;
                  try {
                    await clientApi.cancelOrder(token, modal.order.order_id);
                    closeModal();
                    showToast("Order cancelled", "success");
                  } catch (e) {
                    setModalError(
                      e instanceof Error ? e.message : "Could not cancel order",
                    );
                  }
                }}
                className="rounded-xl bg-[#fa581b] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#e2490b]"
              >
                Yes, cancel
              </button>
            </div>
          </div>
        ) : null}
      </Modal>

      <Toast
        message={toast?.message ?? null}
        tone={toast?.tone}
        onDismiss={() => setToast(null)}
      />
    </div>
  );
}
