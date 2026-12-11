
const express = require("express");
const QRCode = require("qrcode");

const app = express();
const PORT = process.env.PORT || 3000;

app.set("trust proxy", 1);
app.use(express.json({ limit: "20kb" }));

const ADMIN_PASSWORD =
  process.env.ADMIN_PASSWORD || "ChangeThisPassword123";

const WIFI_NAME = process.env.WIFI_NAME || "NirvanaGuest";
const WIFI_PASSWORD = process.env.WIFI_PASSWORD || "";

const APP_URL = process.env.APP_URL || "";

const menu = [
  { id: 1, name: "Paneer Butter Masala", price: 280 },
  { id: 2, name: "Dal Makhani", price: 220 },
  { id: 3, name: "Veg Biryani", price: 250 },
  { id: 4, name: "Butter Naan", price: 50 },
  { id: 5, name: "Masala Tea", price: 40 },
  { id: 6, name: "Fresh Lime Soda", price: 90 }
];

// Temporary order storage.
// Connect PostgreSQL for permanent storage.
let orders = [];
let nextId = 1;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function auth(req, res, next) {
  if (req.headers["x-admin-password"] !== ADMIN_PASSWORD) {
    return res.status(401).json({
      message: "Wrong admin password"
    });
  }
  next();
}

function getBaseUrl(req) {
  return (
    APP_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    `${req.protocol}://${req.get("host")}`
  ).replace(/\/+$/, "");
}

// GUEST ORDERING PAGE
app.get("/", (req, res) => {
  const mode = ["table", "room"].includes(req.query.mode)
    ? req.query.mode
    : "";

  const id = String(req.query.id || "")
    .replace(/[^a-zA-Z0-9-]/g, "")
    .slice(0, 20);

  const location = mode
    ? (mode === "room" ? "Room " : "Table ") + id
    : "";

  res.send(`<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Nirvana Resort - Guest Ordering</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#fffaf0;color:#38231c;font-family:Arial}
header{background:#4b1722;color:#f2d58f;text-align:center;padding:24px}
main{max-width:700px;margin:auto;padding:18px}
.card{background:white;padding:18px;margin:15px 0;border-radius:12px;border:1px solid #ddc99c}
button{background:#8b3040;color:white;border:0;padding:12px 18px;border-radius:7px;margin:5px;cursor:pointer;font-weight:bold}
input{width:100%;padding:13px;margin:8px 0;border:1px solid #ccc;border-radius:6px}
.food{display:flex;justify-content:space-between;align-items:center;gap:10px}
.food button{flex-shrink:0}
.qr{text-align:center}
.qr img{width:220px;max-width:100%}
.price{font-weight:bold;color:#8b3040}
#message{font-weight:bold;color:#27723a}
</style>
</head>
<body>
<header>
<h1>NIRVANA RESORT</h1>
<p>Royal Hospitality | Joshimath</p>
</header>
<main>
<div class="card">
<h2>Welcome to Nirvana Resort</h2>
<p>Enjoy delicious food and royal hospitality.</p>
<p><b>Your location:</b> ${escapeHtml(location || "Please enter your room or table number")}</p>
</div>

<h2>Restaurant Menu</h2>
<div id="menu">Loading menu...</div>

<div class="card">
<h2>Your Cart</h2>
<div id="cart">Cart is empty</div>
<input id="guest" placeholder="Your name" maxlength="80">
<input id="phone" placeholder="Mobile number" maxlength="20">
<input id="location" placeholder="Room number or Table number" maxlength="40" value="${escapeHtml(location)}">
<input id="notes" placeholder="Special instructions" maxlength="200">
<button onclick="placeOrder()">PLACE ORDER</button>
<p id="message"></p>
</div>

<div class="card qr">
<h2>Guest Wi-Fi</h2>
<p>Network: ${escapeHtml(WIFI_NAME)}</p>
<img src="/wifi-qr" alt="Guest Wi-Fi QR Code"
onerror="this.style.display='none';document.getElementById('wifierror').textContent='Wi-Fi QR is not configured yet.'">
<p id="wifierror"></p>
<p>Scan the QR code to connect to guest Wi-Fi.</p>
</div>
</main>

<script>
let menuItems = [];
let cart = {};

async function loadMenu() {
  try {
    const r = await fetch("/api/menu");
    menuItems = await r.json();

    document.getElementById("menu").innerHTML =
      menuItems.map(x =>
        '<div class="card food"><span>' +
        x.name + ' - ₹' + x.price +
        '</span><button onclick="add(' + x.id +
        ')">ADD</button></div>'
      ).join("");
  } catch (e) {
    document.getElementById("menu").textContent =
      "Menu could not load. Please refresh.";
  }
}

function add(id) {
  cart[id] = (cart[id] || 0) + 1;
  showCart();
}

function removeItem(id) {
  if (!cart[id]) return;
  cart[id]--;
  if (cart[id] <= 0) delete cart[id];
  showCart();
}

function showCart() {
  let total = 0;
  let html = "";

  menuItems.forEach(x => {
    if (cart[x.id]) {
      total += x.price * cart[x.id];
      html += '<p>' + x.name + ' × ' + cart[x.id] +
        ' <button onclick="removeItem(' + x.id +
        ')">-</button></p>';
    }
  });

  document.getElementById("cart").innerHTML =
    html || "Cart is empty";

  if (html) {
    document.getElementById("cart").innerHTML +=
      "<h3>Total: ₹" + total + "</h3>";
  }
}

async function placeOrder() {
  const name = document.getElementById("guest").value.trim();
  const phone = document.getElementById("phone").value.trim();
  const location = document.getElementById("location").value.trim();
  const notes = document.getElementById("notes").value.trim();

  if (!name || !phone || !location || !Object.keys(cart).length) {
    alert("Enter your name, mobile number, room/table number and select food.");
    return;
  }

  const items = Object.keys(cart).map(id => ({
    id: Number(id),
    quantity: cart[id]
  }));

  const message = document.getElementById("message");
  message.textContent = "Sending your order...";

  try {
    const r = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        phone,
        location,
        notes,
        items
      })
    });

    const data = await r.json();

    if (!r.ok) {
      message.textContent = data.message || "Order failed.";
      return;
    }

    message.textContent =
      data.message + " Order #" + data.id;

    cart = {};
    showCart();

    document.getElementById("notes").value = "";
  } catch (e) {
    message.textContent =
      "Connection problem. Please try again.";
  }
}

loadMenu();
</script>
</body>
</html>`);
});

// MENU API
app.get("/api/menu", (req, res) => {
  res.json(menu);
});

// RECEIVE GUEST ORDERS
app.post("/api/orders", (req, res) => {
  const { name, phone, items, location, notes } = req.body || {};

  if (
    !name || !phone || !location ||
    !Array.isArray(items) || !items.length
  ) {
    return res.status(400).json({
      message: "Complete all details."
    });
  }

  if (items.length > menu.length) {
    return res.status(400).json({
      message: "Too many different items."
    });
  }

  let total = 0;
  const selected = [];

  for (const item of items) {
    const product = menu.find(
      x => x.id === Number(item.id)
    );

    const quantity = Number(item.quantity);

    if (
      !product ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 20
    ) {
      return res.status(400).json({
        message: "Invalid order item."
      });
    }

    selected.push({
      name: product.name,
      price: product.price,
      quantity
    });

    total += product.price * quantity;
  }

  const order = {
    id: nextId++,
    name: String(name).slice(0, 80),
    phone: String(phone).slice(0, 20),
    location: String(location).slice(0, 40),
    notes: String(notes || "").slice(0, 200),
    items: selected,
    total,
    status: "Received",
    date: new Date().toISOString()
  };

  orders.push(order);

  console.log("NEW ORDER:", order);

  res.status(201).json({
    message: "Your order has been received!",
    id: order.id
  });
});

// WI-FI QR CODE
app.get("/wifi-qr", async (req, res) => {
  try {
    if (
      !WIFI_PASSWORD ||
      WIFI_PASSWORD === "CHANGE_WIFI_PASSWORD"
    ) {
      return res.status(503).send(
        "Please configure WIFI_PASSWORD in Render."
      );
    }

    function wifiEscape(value) {
      return String(value).replace(/[\\;,:"]/g, "\\$&");
    }

    const data =
      "WIFI:T:WPA;S:" + wifiEscape(WIFI_NAME) +
      ";P:" + wifiEscape(WIFI_PASSWORD) + ";;";

    const png = await QRCode.toBuffer(data);

    res.type("png").send(png);
  } catch (e) {
    console.error(e);
    res.status(500).send("QR generation failed");
  }
});

// ADMIN DASHBOARD
app.get("/admin", (req, res) => {
  res.send(`<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Nirvana Resort Admin</title>
<style>
*{box-sizing:border-box}
body{font-family:Arial;background:#fffaf0;padding:15px;color:#38231c}
header{background:#4b1722;color:#f2d58f;padding:20px;text-align:center}
.card{background:white;padding:15px;margin:12px 0;border-radius:10px;border:1px solid #ddc99c}
input,select{padding:12px;width:100%;margin:8px 0;border:1px solid #ccc;border-radius:6px}
button{background:#8b3040;color:white;padding:12px;border:0;border-radius:6px;margin:5px;cursor:pointer}
img{max-width:100%;height:auto}
.status{font-weight:bold;color:#8b3040}
</style>
</head>
<body>
<header>
<h1>NIRVANA RESORT</h1>
<h3>Admin Dashboard</h3>
</header>

<div class="card">
<h3>Admin Login</h3>
<input id="password" type="password" placeholder="Admin password">
<button onclick="login()">LOGIN</button>
<p id="msg"></p>
</div>

<div id="panel" hidden>
<h2>Restaurant Orders</h2>
<button onclick="loadOrders()">REFRESH ORDERS</button>
<div id="orders">No orders yet</div>

<div class="card">
<h2>Generate Room / Table QR</h2>
<select id="type">
<option value="room">Guest Room</option>
<option value="table">Restaurant Table</option>
</select>
<input id="number" placeholder="Enter room number e.g. 101">
<button onclick="generateQR()">GENERATE QR</button>
<div id="qr"></div>
</div>

<div class="card">
<h2>Guest Wi-Fi QR</h2>
<p>Generate the guest Wi-Fi QR by opening this link after configuring your Wi-Fi password:</p>
<a href="/wifi-qr" target="_blank">Open Wi-Fi QR Code</a>
</div>
</div>

<script>
let key = "";
let firstLoad = true;
let lastOrderId = 0;
let refreshTimer = null;

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  })[c]);
}

function beep() {
  try {
    const AudioContext =
      window.AudioContext || window.webkitAudioContext;
    const context = new AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();

    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.frequency.value = 880;
    gain.gain.value = 0.15;
    oscillator.start();

    oscillator.stop(context.currentTime + 0.3);
  } catch (e) {}
}

function login() {
  key = document.getElementById("password").value;
  firstLoad = true;
  loadOrders();
}

async function loadOrders() {
  const r = await fetch("/admin/orders", {
    headers: { "x-admin-password": key }
  });

  if (!r.ok) {
    document.getElementById("msg").textContent =
      "Incorrect password";
    return;
  }

  document.getElementById("msg").textContent =
    "Login successful";

  document.getElementById("panel").hidden = false;

  const data = await r.json();

  if (!firstLoad && data.length) {
    const newest = Math.max(...data.map(o => o.id));
    if (newest > lastOrderId) beep();
  }

  if (data.length) {
    lastOrderId = Math.max(
      lastOrderId,
      ...data.map(o => o.id)
    );
  }

  firstLoad = false;

  document.getElementById("orders").innerHTML =
    data.length ? data.map(o =>
      '<div class="card">' +
      '<h3>Order #' + esc(o.id) + '</h3>' +
      '<p><b>Guest:</b> ' + esc(o.name) + '</p>' +
      '<p><b>Mobile:</b> ' + esc(o.phone) + '</p>' +
      '<p><b>Room/Table:</b> ' + esc(o.location) + '</p>' +
      '<p><b>Items:</b> ' +
      o.items.map(i =>
        esc(i.name) + ' × ' + esc(i.quantity)
      ).join(", ") + '</p>' +
      '<p><b>Instructions:</b> ' + esc(o.notes || "None") + '</p>' +
      '<h3>Total: ₹' + esc(o.total) + '</h3>' +
      '<p class="status">Status: ' + esc(o.status) + '</p>' +
      '<p>' + esc(new Date(o.date).toLocaleString()) + '</p>' +
      '<button onclick="update(' + o.id + ',\\'Preparing\\')">Preparing</button>' +
      '<button onclick="update(' + o.id + ',\\'Ready\\')">Ready</button>' +
      '<button onclick="update(' + o.id + ',\\'Delivered\\')">Delivered</button>' +
      '</div>'
    ).join("") : "No orders yet";

  if (!refreshTimer) {
    refreshTimer = setInterval(loadOrders, 10000);
  }
}

async function update(id, status) {
  const r = await fetch("/admin/orders/" + id, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "x-admin-password": key
    },
    body: JSON.stringify({ status })
  });

  if (!r.ok) {
    alert("Could not update order.");
    return;
  }

  loadOrders();
}

async function generateQR() {
  const type = document.getElementById("type").value;
  const id = document.getElementById("number").value.trim();

  if (!id) {
    alert("Enter a room or table number.");
    return;
  }

  const r = await fetch(
    "/admin/qr?type=" + type +
    "&id=" + encodeURIComponent(id),
    {
      headers: { "x-admin-password": key }
    }
  );

  const d = await r.json();

  if (!r.ok) {
    alert(d.message || "QR generation failed.");
    return;
  }

  document.getElementById("qr").innerHTML =
    '<h3>' + esc(type) + ' ' + esc(id) + '</h3>' +
    '<img width="240" src="' + d.qr + '" alt="Room QR">' +
    '<p><a target="_blank" href="' +
    esc(d.url) + '">' + esc(d.url) + '</a></p>' +
    '<button onclick="window.print()">PRINT QR</button>';
}
</script>
</body>
</html>`);
});

// GET ALL ORDERS
app.get("/admin/orders", auth, (req, res) => {
  res.json([...orders].reverse());
});

// UPDATE ORDER STATUS
app.patch("/admin/orders/:id", auth, (req, res) => {
  const order = orders.find(
    x => x.id === Number(req.params.id)
  );

  if (!order) {
    return res.status(404).json({
      message: "Order not found"
    });
  }

  const allowed = [
    "Received",
    "Preparing",
    "Ready",
    "Delivered"
  ];

  if (!allowed.includes(req.body.status)) {
    return res.status(400).json({
      message: "Invalid status"
    });
  }

  order.status = req.body.status;
  res.json(order);
});

// GENERATE ROOM AND TABLE QR
app.get("/admin/qr", auth, async (req, res) => {
  try {
    const type = req.query.type;
    const id = String(req.query.id || "");

    if (
      !["table", "room"].includes(type) ||
      !/^[a-zA-Z0-9-]{1,20}$/.test(id)
    ) {
      return res.status(400).json({
        message: "Invalid room or table details."
      });
    }

    const url =
      getBaseUrl(req) +
      "/?mode=" + type +
      "&id=" + encodeURIComponent(id);

    const qr = await QRCode.toDataURL(url);

    res.json({ url, qr });
  } catch (e) {
    console.error(e);
    res.status(500).json({
      message: "QR generation failed."
    });
  }
});

// START SERVER
app.listen(PORT, "0.0.0.0", () => {
  console.log("Nirvana Resort running on port " + PORT);
});
