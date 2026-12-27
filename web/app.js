const $ = (s) => document.querySelector(s);
const esc = (x) =>
  String(x).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const icon = (name) => '<i data-lucide="' + name + '"></i>';
const draw = () => lucide.createIcons();
const btn = (a, t, cls = "outline") =>
  '<button type="button" class="' +
  cls +
  '" data-action="' +
  a +
  '">' +
  t +
  "</button>";
const askBtn = (msg, t, cls = "outline") =>
  '<button class="' +
  cls +
  '" data-ask="' +
  esc(msg) +
  '">' +
  esc(t) +
  "</button>";
const diets = {
  veg: "Vegetarian",
  jain: "Jain",
  nonveg: "Non-veg",
  eggetarian: "Eggetarian",
};
const allergens = {
  peanut: "Peanuts",
  tree_nut: "Tree nuts",
  dairy: "Dairy",
  egg: "Egg",
  soy: "Soy",
  gluten: "Gluten",
  shellfish: "Shellfish",
};
const cities = ["Bengaluru", "Chennai", "Delhi", "Hyderabad", "Mumbai", "Pune"];
const feed = $("#feed"),
  conversation = $("#conversation"),
  dialog = $("dialog"),
  input = $("textarea");
let token = localStorage.twiggy,
  profile,
  email,
  cart,
  orders = [],
  busy = false,
  reader,
  sound = false,
  toastTimer,
  stt;
const speak = (t) => {
  if (sound && window.speechSynthesis) {
    speechSynthesis.cancel();
    const msg = new SpeechSynthesisUtterance(t);
    msg.lang = "en-IN";
    speechSynthesis.speak(msg);
  }
};
function toast(msg) {
  if (dialog.open) {
    $("#problem").textContent = msg;
    return;
  }
  $("#toast").textContent = msg;
  $("#toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").hidden = true), 4500);
}
async function api(path, body, method, signal) {
  const res = await fetch("/api/" + path, {
    method: method ?? (body ? "POST" : "GET"),
    headers: {
      "content-type": "application/json",
      authorization: "Bearer " + token,
    },
    body: body && JSON.stringify(body),
    signal,
  });
  if (!res.ok) {
    const problem = await res.json().catch(() => ({}));
    throw Object.assign(new Error(problem.error || "Connection failed"), {
      status: res.status,
    });
  }
  return res.headers.get("content-type")?.includes("event-stream")
    ? res
    : res.json();
}
async function readEvents(res, fn) {
  let pending = "";
  for await (const chunk of res.body.pipeThrough(new TextDecoderStream())) {
    const blocks = (pending + chunk).split("\n\n");
    pending = blocks.pop();
    for (const block of blocks)
      if (block.startsWith("data: ")) {
        const { type, data } = JSON.parse(block.slice(6));
        fn(type, data);
      }
  }
}
function scroll() {
  feed.scrollTop = feed.scrollHeight;
}
function status(t) {
  $("#status").textContent = t;
  $("#status").classList.toggle("live", t === "Online");
}
function showState(next) {
  const old = orders;
  if (cart && cart.revision !== next.cart.revision) {
    const total = (c) => c.items.reduce((n, i) => n + i.quantity, 0);
    if (!busy && total(next.cart) > total(cart)) {
      toast("Your cart was updated. Review it before checkout.");
      conversation.querySelectorAll(".actions").forEach((el) => el.remove());
    }
  }
  orders = next.orders;
  if (cart?.revision !== next.cart.revision) renderCart(next.cart);
  for (const o of orders) {
    const prev = old.find((x) => x.order_id === o.order_id);
    if (prev && o.status !== prev.status) {
      const text = o.items[0].restaurant_name + " · " + orderStatus(o.status);
      const update = document.createElement("div");
      update.className = "tracking";
      update.textContent = text;
      conversation.append(update);
      $("#welcome").hidden = true;
      scroll();
      speak(text);
    }
  }
  if (dialog.open && $("#title").textContent === "My orders") showOrders();
}
function orderStatus(s) {
  return {
    PLACED: "Order placed",
    ACCEPTED: "Order accepted",
    PREPARING: "Preparing your food",
    OUT_FOR_DELIVERY: "Out for delivery",
    DELIVERED: "Delivered",
    CANCELLED: "Cancelled",
  }[s];
}
async function watch() {
  reader?.abort();
  const current = (reader = new AbortController());
  while (!current.signal.aborted) {
    try {
      const res = await api("events", null, "GET", current.signal);
      status("Online");
      await readEvents(res, (_, state) => showState(state));
      await new Promise((r) => setTimeout(r, 300));
      continue;
    } catch (e) {
      if (e.name === "AbortError") return;
      if (e.status === 401) {
        status("Expired");
        toast("Session expired. Sign in again.");
        return;
      }
    }
    if (!current.signal.aborted) {
      status("Reconnecting");
      await new Promise((r) => setTimeout(r, 2200));
    }
  }
}
function renderCart(c) {
  cart = c;
  const count = c.items.reduce((n, i) => n + i.quantity, 0);
  $("#count").textContent = $("#countTop").textContent = count;
  $("#cart").innerHTML = !count
    ? '<div class="blank"><img src="bag.webp" alt=""><h3>Your cart is empty</h3><p>Chat with Genie to find something delicious.</p></div>'
    : '<div class="lines">' +
      c.items
        .map(
          (i) =>
            '<div class="line"><strong>' +
            esc(i.name) +
            "</strong><p>" +
            esc(i.restaurant_name) +
            " · " +
            i.eta_minutes +
            " min</p><p>" +
            esc(i.veg_type) +
            " · Spice " +
            i.spice_level +
            "/5" +
            (i.allergens.length
              ? " · Contains " +
                esc(i.allergens.join(", ").replaceAll("_", " "))
              : "") +
            '</p><div class="row end"><div class="stepper"><button aria-label="Remove one" data-edit="' +
            i.id +
            '" data-n="' +
            (i.quantity - 1) +
            '">' +
            icon(i.quantity === 1 ? "trash-2" : "minus") +
            "</button>" +
            i.quantity +
            '<button aria-label="Add one" data-edit="' +
            i.id +
            '" data-n="' +
            (i.quantity + 1) +
            '">' +
            icon("plus") +
            "</button></div><b>₹" +
            i.subtotal +
            "</b></div></div>",
        )
        .join("") +
      "</div>" +
      '<div class="summary"><div class="row">Total<strong>₹' +
      c.total +
      "</strong></div><p>" +
      c.eta_minutes +
      " min · " +
      esc(c.address) +
      ", " +
      esc(c.city) +
      "</p>" +
      (c.requires_extra_confirmation
        ? '<p class="warning">Extra confirmation required</p>'
        : "") +
      askBtn("Preview order", "Review order", "primary") +
      "</div>";
  draw();
}
function renderPrefs() {
  $("#city").textContent = profile.city;
  $("#avatar").innerHTML = email
    ? esc(email.slice(0, 2).toUpperCase())
    : icon("user-round");
  const row = (i, t, v) =>
    '<div class="row">' +
    icon(i) +
    "<span>" +
    t +
    "</span><strong>" +
    v +
    "</strong></div>";
  $("#prefs").innerHTML =
    row(
      "leaf",
      "Diet",
      ["veg", "jain"].includes(profile.diet)
        ? '<b class="vegtag">' + icon("leaf") + diets[profile.diet] + "</b>"
        : diets[profile.diet],
    ) +
    row(
      "shield-alert",
      "Allergies",
      profile.allergens.map((k) => allergens[k]).join(", ") || "None",
    ) +
    row("wallet", "Budget", "₹" + profile.budget);
  draw();
}
function modal(title, body) {
  $("#title").textContent = title;
  $("#modal").innerHTML = body + '<div id="problem" role="alert"></div>';
  draw();
  if (!dialog.open) dialog.showModal();
}
function prefs() {
  const options = (values, key) =>
    Object.entries(values)
      .map(
        ([k, v]) =>
          '<option value="' +
          k +
          '" ' +
          (profile[key] === k ? "selected" : "") +
          ">" +
          v +
          "</option>",
      )
      .join("");
  modal(
    "Your preferences",
    '<form id="profile"><label>Delivery city<select name="city">' +
      options(Object.fromEntries(cities.map((c) => [c, c])), "city") +
      '</select></label><label>Delivery address<input name="address" required maxlength="150" value="' +
      esc(profile.address) +
      '"></label><div class="pair"><label>Diet<select name="diet">' +
      options(diets, "diet") +
      '</select></label><label>Budget (₹)<input name="budget" type="number" min="1" max="100000" value="' +
      profile.budget +
      '" required></label></div><fieldset><legend>Allergies</legend>' +
      Object.entries(allergens)
        .map(
          ([k, v]) =>
            '<label><input type="checkbox" name="allergens" value="' +
            k +
            '" ' +
            (profile.allergens.includes(k) ? "checked" : "") +
            ">" +
            v +
            "</label>",
        )
        .join("") +
      '</fieldset><small>ETAs use the city centre unless you provide coordinates. Updating preferences removes incompatible items and resets checkout.</small><details><summary>Delivery coordinates (optional)</summary><div class="pair"><label>Latitude<input name="lat" type="number" step="any" min="-90" max="90" value="' +
      (profile.lat ?? "") +
      '"></label><label>Longitude<input name="lng" type="number" step="any" min="-180" max="180" value="' +
      (profile.lng ?? "") +
      '"></label></div></details><button class="primary">Save preferences</button></form>',
  );
  $("select[name=city]").onchange = () => {
    $("[name=lat]").value = $("[name=lng]").value = "";
    $("[name=address]").value = "City centre";
  };
}
function account() {
  const body = email
    ? "<strong>" + esc(email) + "</strong><p>Signed in to Twiggy</p>"
    : "<strong>Guest account</strong><p>Sign up to keep your preferences and access your order history across devices.</p>";
  modal(
    "My account",
    body +
      '<div class="actions">' +
      (email
        ? btn("logout", "Sign out")
        : btn("login", "Log in") + btn("signup", "Sign up", "primary")) +
      btn("prefs", "Preferences") +
      "</div>",
  );
}
function auth(kind) {
  const label = kind === "signup" ? "Sign up" : "Log in";
  modal(
    label,
    '<form id="' +
      kind +
      '"><label>Email<input name="email" type="email" autocomplete="email" required></label><label>Password<input name="password" type="password" minlength="8" maxlength="128" placeholder="At least 8 characters" required autocomplete="' +
      (kind === "signup" ? "new" : "current") +
      '-password"></label><small>Guest orders and cart stay with the guest account.</small><button class="primary">' +
      label +
      "</button></form>",
  );
}
function showOrders() {
  modal(
    "My orders",
    orders.length
      ? orders
          .map(
            (o) =>
              '<div class="order"><strong>' +
              orderStatus(o.status) +
              "</strong><p>" +
              new Date(o.created_at).toLocaleString("en-IN") +
              "</p>" +
              o.items
                .map(
                  (i) => "<div>" + i.quantity + " × " + esc(i.name) + "</div>",
                )
                .join("") +
              "<p>₹" +
              o.total +
              " · " +
              esc(o.city) +
              '</p><div class="actions">' +
              (["ACCEPTED", "PLACED"].includes(o.status)
                ? btn("cancel:" + o.order_id, "Cancel order")
                : "") +
              "</div></div>",
          )
          .join("")
      : "<p>Your orders will appear here after checkout.</p>",
  );
}
function resetPage() {
  conversation.innerHTML = "";
  $("#welcome").hidden = false;
  input.value = "";
  input.style.height = "auto";
  window.speechSynthesis?.cancel();
}
async function submit(msg) {
  if (!msg.trim() || busy || !token) return;
  busy = true;
  $("#send").disabled = true;
  input.value = "";
  input.style.height = "auto";
  $("#welcome").hidden = true;
  $("#side").classList.remove("open");
  for (const el of conversation.querySelectorAll(".actions")) el.remove();
  conversation.insertAdjacentHTML(
    "beforeend",
    '<div class="user"><span>' +
      esc(msg) +
      '</span></div><div class="reply"><img src="/genie.webp" alt="Genie"><div><details hidden><summary></summary><div class="trace"></div></details><div class="text">Checking…</div><div class="actions"></div></div></div>',
  );
  const reply = conversation.lastElementChild,
    trace = reply.querySelector("details"),
    text = reply.querySelector(".text"),
    actions = reply.querySelector(".actions");
  scroll();
  let n = 0,
    message = "";
  try {
    await readEvents(await api("chat", { message: msg }), (type, data) => {
      if (type === "tool") {
        trace.hidden = false;
        trace.querySelector("summary").textContent =
          ++n + " tool call" + (n === 1 ? "" : "s");
        const div = document.createElement("div");
        div.textContent =
          (data.ok ? "✓ " : "× ") + data.name + " · " + data.summary;
        if (Object.keys(data.args).length)
          div.title = JSON.stringify(data.args);
        trace.querySelector(".trace").append(div);
      } else if (type === "text") text.textContent = message += data;
      else if (type === "error") text.textContent = data;
      else if (type === "done") {
        text.textContent = data.text;
        speak(data.text);
        if (["preview", "reconfirm"].includes(data.kind)) {
          actions.innerHTML =
            askBtn(
              "Yes",
              data.kind === "preview"
                ? "Yes, place order"
                : "Yes, confirm ₹" + data.total,
              "primary",
            ) + askBtn("No", "Not now");
        }
        if (data.alternative)
          actions.innerHTML = askBtn(
            "Add alternative",
            "Add " + data.alternative.name,
          );
        if (data.options)
          actions.innerHTML = data.options
            .map((d, i) => askBtn("Option " + (i + 1), d.name))
            .join("");
        if (data.kind === "placed")
          actions.innerHTML = btn("orders", "Track order");
      }
      scroll();
    });
    renderCart(await api("tools/view_cart", {}));
  } catch (e) {
    text.textContent = e.message;
  } finally {
    busy = false;
    $("#send").disabled = false;
    scroll();
  }
}
function mic() {
  const Recognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition)
    return toast(
      "Voice input needs a browser with speech recognition, such as Chrome.",
    );
  if (stt) return stt.stop();
  stt = new Recognition();
  stt.lang = "en-IN";
  stt.onresult = (e) => {
    input.value = e.results[0][0].transcript;
    input.focus();
  };
  stt.onerror = (e) =>
    toast("Microphone unavailable (" + e.error + "). You can still type.");
  stt.onend = () => {
    $("#mic").classList.remove("on");
    stt = null;
  };
  stt.start();
  $("#mic").classList.add("on");
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const { action, ask, edit, n } = b.dataset;
  try {
    if (ask) return submit(ask);
    if (edit && !busy) {
      renderCart(
        await api("tools/add_to_cart", {
          mode: "set",
          dish_id: edit,
          quantity: Number(n),
          revision: cart.revision,
        }),
      );
      conversation.querySelectorAll(".actions").forEach((el) => el.remove());
      return;
    }
    if (!action) return;
    if (action === "close") return dialog.close();
    if (action === "cart") return $("#side").classList.add("open");
    if (action === "closeSide") return $("#side").classList.remove("open");
    if (action === "mic") return mic();
    if (action === "sound") {
      if (!window.speechSynthesis)
        return toast("Reading aloud isn’t available in this browser.");
      sound = !sound;
      b.classList.toggle("on", sound);
      b.innerHTML = icon(sound ? "volume-2" : "volume-x");
      draw();
      if (sound) speak("Voice replies on");
      else speechSynthesis.cancel();
      return;
    }
    if (!profile) return toast("Connecting to Twiggy…");
    if (action === "group") return share();
    if (action === "invite") {
      const invite = await api("group", {});
      const link = location.origin + "/#group=" + invite.key;
      modal(
        "Group order",
        '<p>Send this link to your friends. It expires in 30 minutes or when you place the order, change preferences, or start a new chat.</p><br><input aria-label="Group link" readonly value="' +
          esc(link) +
          '"><div class="actions">' +
          btn("copy", "Copy link", "primary") +
          btn("stop", "End group") +
          "</div>",
      );
      return;
    }
    if (action === "copy") {
      const field = $("#modal input");
      field.select();
      try {
        await navigator.clipboard.writeText(field.value);
        b.textContent = "Copied";
      } catch {
        toast("Copy the selected link using your device.");
      }
      return;
    }
    if (action === "stop") {
      await api("group", null, "DELETE");
      dialog.close();
      return toast("Group link disabled");
    }
    if (action.startsWith("join:")) {
      b.disabled = true;
      try {
        const r = await api("group/join", {
          key: groupKey,
          dish_id: action.slice(5),
        });
        b.textContent = "Added";
        $("#added").textContent = r.added.name + " added to the host’s cart.";
      } catch (e) {
        b.disabled = false;
        throw e;
      }
      return;
    }
    if (action === "orders") {
      orders = await api("orders");
      return showOrders();
    }
    if (action === "account") return account();
    if (action === "prefs") return prefs();
    if (action === "login" || action === "signup") return auth(action);
    if (action === "logout") {
      await api("logout", {});
      localStorage.removeItem("twiggy");
      location.reload();
      return;
    }
    if (action === "new") {
      if (busy) return toast("Please wait for Genie to finish.");
      if (cart?.items.length)
        return modal(
          "Start a new chat?",
          '<p>This clears your cart and chat. Your orders and preferences will be saved.</p><div class="actions">' +
            btn("close", "Keep chat") +
            btn("reset", "Clear and start", "primary") +
            "</div>",
        );
      await api("chat/reset", {});
      resetPage();
    }
    if (action === "reset") {
      renderCart(
        await api("tools/add_to_cart", {
          mode: "clear",
          revision: cart.revision,
        }),
      );
      await api("chat/reset", {});
      resetPage();
      dialog.close();
    }
    if (action.startsWith("cancel:"))
      return modal(
        "Cancel this order?",
        "<p>" +
          esc(
            orders.find((o) => o.order_id === action.slice(7)).items[0].name,
          ) +
          '</p><div class="actions">' +
          btn("close", "Keep order") +
          btn("confirm:" + action.slice(7), "Yes, cancel", "primary") +
          "</div>",
      );
    if (action.startsWith("confirm:")) {
      await api("tools/cancel_order", { order_id: action.slice(8) });
      dialog.close();
      toast("Order cancelled");
    }
  } catch (e) {
    toast(e.message);
  }
});
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target;
  if (f.id === "filterGroup") {
    try {
      await join(f.query.value);
    } catch (e) {
      toast(e.message);
    }
    return;
  }
  if (f.id === "composer") return submit(input.value);
  const data = new FormData(f),
    body = Object.fromEntries(data);
  try {
    if (f.id === "profile") {
      body.budget = Number(body.budget);
      body.allergens = data.getAll("allergens");
      for (const k of ["lat", "lng"])
        if (body[k] === "") delete body[k];
        else body[k] = Number(body[k]);
      profile = (await api("profile", body, "PUT")).profile;
      renderPrefs();
      renderCart(await api("tools/view_cart", {}));
      dialog.close();
      toast("Preferences saved");
      conversation.querySelectorAll(".actions").forEach((el) => el.remove());
    } else {
      localStorage.twiggy = (await api(f.id, { ...body, profile })).token;
      location.reload();
    }
  } catch (e) {
    toast(e.message);
  }
});
input.oninput = () => {
  input.style.height = "auto";
  input.style.height = input.scrollHeight + "px";
};
input.onkeydown = (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    submit(input.value);
  }
};
const groupKey = location.hash.match(/^#group=([\w-]{32})$/)?.[1];
function share() {
  modal(
    "Start a group order",
    "<p>Invite friends to add dishes from " +
      esc(profile.city) +
      ' to your cart. Every addition checks both people’s saved food preferences. Only you can see your address and approve checkout.</p><p>Anyone with the link can add items. Creating a new link disables the previous one.</p><div class="actions">' +
      btn("invite", "Create invite link", "primary") +
      btn("stop", "End group") +
      "</div>",
  );
}
async function join(query) {
  const data = await api("group/join", { key: groupKey, query });
  modal(
    "Group order · " + esc(data.city),
    '<p>Add to the host’s cart. Your diet and allergy settings still apply.</p><form id="filterGroup"><input name="query" value="' +
      esc(query) +
      '" placeholder="Search for a dish" maxlength="80"><button class="outline">Search</button></form><small id="added" role="status"></small>' +
      (data.dishes
        .map(
          (d) =>
            '<div class="row end"><div><b>' +
            esc(d.name) +
            "</b><br><small>₹" +
            d.price +
            " · " +
            esc(d.restaurant) +
            " · " +
            esc(d.veg_type) +
            "</small><br><small>" +
            esc(d.allergens.join(", ").replaceAll("_", " ")) +
            "</small></div>" +
            btn("join:" + d.id, "Add") +
            "</div>",
        )
        .join("") || "<p>No compatible dishes found.</p>"),
  );
}
async function start() {
  draw();
  try {
    if (!token)
      token = localStorage.twiggy = (
        await api("eval/token", {
          city: "Bengaluru",
          diet: "veg",
          budget: 500,
          allergens: ["peanut"],
        })
      ).token;
    ({ profile, email } = await api("profile"));
    renderPrefs();
    renderCart(await api("tools/view_cart", {}));
    watch();
    if (groupKey) {
      history.replaceState({}, "", location.pathname);
      await join("");
    }
  } catch (e) {
    if (e.status === 401) {
      localStorage.removeItem("twiggy");
      token = null;
      return start();
    }
    toast(e.message);
  }
}
start();
