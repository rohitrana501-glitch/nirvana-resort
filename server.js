
const express = require("express");
const QRCode = require("qrcode");

const app = express();
const PORT = process.env.PORT || 3000;

const ADMIN_PASSWORD =
  process.env.ADMIN_PASSWORD || "ChangeThisPassword123";

const WIFI_NAME = process.env.WIFI_NAME || "NirvanaGuest";
const WIFI_PASSWORD =
  process.env.WIFI_PASSWORD || "CHANGE_WIFI_PASSWORD";

app.use(express.json());

let orders = [];
let nextId = 1;

let menu = [
  {id:1,name:"Paneer Butter Masala",price:280},
  {id:2,name:"Dal Makhani",price:220},
  {id:3,name:"Veg Biryani",price:250},
  {id:4,name:"Butter Naan",price:50},
  {id:5,name:"Masala Tea",price:40},
  {id:6,name:"Fresh Lime Soda",price:90}
];

function auth(req,res,next) {
  if (req.headers["x-admin-password"] !== ADMIN_PASSWORD) {
    return res.status(401).json({message:"Wrong admin password"});
  }
  next();
}

const express = require("express");
const QRCode = require("qrcode");
const PORT = process.env.PORT || 3000;
const app = express();
const PORT = 3000;

const ADMIN_PASSWORD =
  process.env.ADMIN_PASSWORD || "ChangeThisPassword123";

const WIFI_NAME = process.env.WIFI_NAME || "NirvanaGuest";
const WIFI_PASSWORD =
  process.env.WIFI_PASSWORD || "CHANGE_WIFI_PASSWORD";

app.use(express.json());

let orders = [];
let nextId = 1;

let menu = [
  {id:1,name:"Paneer Butter Masala",price:280},
  {id:2,name:"Dal Makhani",price:220},
  {id:3,name:"Veg Biryani",price:250},
  {id:4,name:"Butter Naan",price:50},
  {id:5,name:"Masala Tea",price:40},
  {id:6,name:"Fresh Lime Soda",price:90}
];

function auth(req,res,next) {
  if (req.headers["x-admin-password"] !== ADMIN_PASSWORD) {
    return res.status(401).json({message:"Wrong admin password"});
  }
  next();
}

app.get("/", (req,res) => {
  const mode = ["table","room"].includes(req.query.mode)
    ? req.query.mode : "";
  const id = String(req.query.id || "").replace(/[^a-zA-Z0-9-]/g,"");
  const location = mode ? mode + " " + id : "Guest";

  res.send(`<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Nirvana Resort</title>
<style>
body{margin:0;background:#fffaf0;color:#38231c;font-family:Arial}
header{background:#4b1722;color:#f2d58f;text-align:center;padding:24px}
main{max-width:700px;margin:auto;padding:18px}
.card{background:white;padding:18px;margin:15px 0;border-radius:12px;border:1px solid #ddc99c}
button{background:#8b3040;color:white;border:0;padding:12px 18px;border-radius:7px;margin:5px;cursor:pointer}
input{width:95%;padding:13px;margin:8px 0;border:1px solid #ccc;border-radius:6px}
.food{display:flex;justify-content:space-between;align-items:center;gap:10px}
.qr{text-align:center}
.qr img{width:220px;max-width:100%}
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
<p>Location: ${location}</p>
<p>Enjoy delicious food and royal hospitality.</p>
</div>

<h2>Restaurant Menu</h2>
<div id="menu">Loading menu...</div>

<div class="card">
<h2>Your Cart</h2>
<div id="cart">Cart is empty</div>
<input id="guest" placeholder="Your name">
<input id="phone" placeholder="Mobile number">
<input id="notes" placeholder="Special instructions">
<button onclick="placeOrder()">PLACE ORDER</button>
<p id="message"></p>
</div>

<div class="card qr">
<h2>Guest Wi-Fi</h2>
<p>Network: ${WIFI_NAME}</p>
<img src="/wifi-qr" alt="Wi-Fi QR">
<p>Scan to connect to guest Wi-Fi.</p>
</div>

</main>
<script>
let menuItems = [];
let cart = {};

async function loadMenu() {
 const r = await fetch("/api/menu");
 menuItems = await r.json();
 document.getElementById("menu").innerHTML =
 menuItems.map(x =>
 '<div class="card food"><span>' + x.name +
 ' - ₹' + x.price + '</span><button onclick="add(' +
 x.id + ')">Add</button></div>'
 ).join("");
}

function add(id) {
 cart[id] = (cart[id] || 0) + 1;
 showCart();
}

function showCart() {
 let total = 0;
 let html = "";
 menuItems.forEach(x => {
   if(cart[x.id]) {
     total += x.price * cart[x.id];
     html += '<p>' + x.name + ' × ' + cart[x.id] + '</p>';
   }
 });
 document.getElementById("cart").innerHTML =
 html || "Cart is empty";
 if(html) document.getElementById("cart").innerHTML +=
 "<h3>Total: ₹" + total + "</h3>";
}

async function placeOrder() {
 const name = document.getElementById("guest").value;
 const phone = document.getElementById("phone").value;
 if(!name || !phone || !Object.keys(cart).length) {
   alert("Enter your name, phone and select food.");
   return;
 }

 const items = Object.keys(cart).map(id => ({
   id:Number(id), quantity:cart[id]
 }));

 const r = await fetch("/api/orders", {
   method:"POST",
   headers:{"Content-Type":"application/json"},
   body:JSON.stringify({
     name,phone,items,
     location:${JSON.stringify(location)},
     notes:document.getElementById("notes").value
   })
 });

 const data = await r.json();
 document.getElementById("message").textContent =
 data.message + (data.id ? " Order #" + data.id : "");

 if(r.ok) {
   cart = {};
   showCart();
 }
}

loadMenu();
</script>
</body>
</html>`);
});

app.get("/api/menu", (req,res) => {
  res.json(menu);
});

app.post("/api/orders", (req,res) => {
  const {name,phone,items,location,notes} = req.body;

  if (!name || !phone || !Array.isArray(items) || !items.length) {
    return res.status(400).json({message:"Complete all details."});
  }

  let total = 0;
  const selected = [];

  for (const item of items) {
    const product = menu.find(x => x.id === Number(item.id));
    const quantity = Number(item.quantity);

    if (!product || !Number.isInteger(quantity) ||
        quantity < 1 || quantity > 20) {
      return res.status(400).json({message:"Invalid order item."});
    }

    selected.push({
      name:product.name,
      price:product.price,
      quantity
    });

    total += product.price * quantity;
  }

  const order = {
    id:nextId++,
    name:String(name).slice(0,80),
    phone:String(phone).slice(0,20),
    location:String(location || "Guest").slice(0,40),
    notes:String(notes || "").slice(0,200),
    items:selected,
    total,
    status:"Received",
    date:new Date().toISOString()
  };

  orders.push(order);
  res.status(201).json({
    message:"Your order has been received!",
    id:order.id
  });
});

app.get("/wifi-qr", async (req,res) => {
  try {
    const data = "WIFI:T:WPA;S:" + WIFI_NAME +
      ";P:" + WIFI_PASSWORD + ";;";
    const png = await QRCode.toBuffer(data);
    res.type("png").send(png);
  } catch(e) {
    res.status(500).send("QR generation failed");
  }
});

app.get("/admin", (req,res) => {
  res.send(`<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Nirvana Admin</title>
<style>
body{font-family:Arial;background:#fffaf0;padding:15px}
header{background:#4b1722;color:#f2d58f;padding:20px;text-align:center}
.card{background:white;padding:15px;margin:12px 0;border-radius:10px}
input{padding:12px;width:90%}
button{background:#8b3040;color:white;padding:12px;border:0;margin:5px}
</style>
</head>
<body>
<header><h1>NIRVANA RESORT</h1><h3>Admin Dashboard</h3></header>
<div class="card">
<input id="password" type="password" placeholder="Admin password">
<button onclick="login()">LOGIN</button>
<p id="msg"></p>
</div>
<div id="panel" hidden>
<h2>Restaurant Orders</h2>
<button onclick="loadOrders()">REFRESH ORDERS</button>
<div id="orders"></div>
<h2>Generate QR Codes</h2>
<select id="type">
<option value="table">Restaurant Table</option>
<option value="room">Guest Room</option>
</select>
<input id="number" placeholder="Enter T1 or 101">
<button onclick="generateQR()">GENERATE QR</button>
<div id="qr"></div>
</div>
<script>
let key="";
function login() {
 key=document.getElementById("password").value;
 loadOrders(true);
}
async function loadOrders(first) {
 const r=await fetch("/admin/orders",{
   headers:{"x-admin-password":key}
 });
 if(!r.ok) {
   document.getElementById("msg").textContent="Incorrect password";
   return;
 }
 document.getElementById("msg").textContent="Login successful";
 document.getElementById("panel").hidden=false;
 const data=await r.json();
 document.getElementById("orders").innerHTML=data.length ?
 data.map(o =>
 '<div class="card"><h3>Order #'+o.id+'</h3>'+
 '<p>'+o.name+' | '+o.phone+'</p>'+
 '<p>'+o.location+'</p><p>'+
 o.items.map(i=>i.name+' × '+i.quantity).join(", ")+
 '</p><h3>₹'+o.total+'</h3><p>Status: '+o.status+'</p>'+
 '<button onclick="update('+o.id+',\\'Preparing\\')">Preparing</button>'+
 '<button onclick="update('+o.id+',\\'Ready\\')">Ready</button>'+
 '<button onclick="update('+o.id+',\\'Delivered\\')">Delivered</button>'+
 '</div>'
 ).join("") : "No orders yet";
}
async function update(id,status) {
 await fetch("/admin/orders/"+id,{
  method:"PATCH",
  headers:{"Content-Type":"application/json","x-admin-password":key},
  body:JSON.stringify({status})
 });
 loadOrders();
}
async function generateQR() {
 const type=document.getElementById("type").value;
 const id=document.getElementById("number").value;
 if(!id) return alert("Enter a table or room number");
 const r=await fetch("/admin/qr?type="+type+"&id="+encodeURIComponent(id),{
  headers:{"x-admin-password":key}
 });
 const d=await r.json();
 if(!r.ok) return alert(d.message);
 document.getElementById("qr").innerHTML=
 '<h3>'+type+' '+id+'</h3><img width="240" src="'+d.qr+'"><p>'+d.url+'</p>';
}
</script>
</body>
</html>`);
});

app.get("/admin/orders", auth, (req,res) => {
  res.json([...orders].reverse());
});

app.patch("/admin/orders/:id", auth, (req,res) => {
  const order = orders.find(x => x.id === Number(req.params.id));
  if(!order) return res.status(404).json({message:"Order not found"});
  if(!["Received","Preparing","Ready","Delivered"].includes(req.body.status)) {
    return res.status(400).json({message:"Invalid status"});
  }
  order.status = req.body.status;
  res.json(order);
});

app.get("/admin/qr", auth, async (req,res) => {
  const type = req.query.type;
  const id = String(req.query.id || "");

  if(!["table","room"].includes(type) ||
     !/^[a-zA-Z0-9-]{1,20}$/.test(id)) {
    return res.status(400).json({message:"Invalid QR details"});
  }

  const host = process.env.APP_URL || "http://localhost:" + PORT;
  const url = host + "/?mode=" + type + "&id=" + encodeURIComponent(id);

  const qr = await QRCode.toDataURL(url);
  res.json({url,qr});
});

app.listen(PORT,"0.0.0.0",() => {
  console.log("Nirvana Resort running at http://localhost:" + PORT);
  console.log("Guest app: http://localhost:" + PORT);
  console.log("Admin: http://localhost:" + PORT + "/admin");
});
