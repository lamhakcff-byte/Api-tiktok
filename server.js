const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(express.json({ limit: "10kb" }));

const DIR = path.join(__dirname, "data");
const CFG_FILE = path.join(DIR, "config.json");
const ORD_FILE = process.env.ORDERS_FILE || path.join(DIR, "orders.json");
const STATUSES = ["Chờ xử lý", "Đang chạy", "Hoàn thành", "Đã hủy"];

const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
let orders = readJson(ORD_FILE, []);
const save = () => {
  try { fs.writeFileSync(ORD_FILE, JSON.stringify(orders, null, 2)); }
  catch (e) { console.error("không ghi được orders:", e.message); }
};
const nf = n => n.toLocaleString("vi-VN");

function config() {
  const c = readJson(CFG_FILE, {});
  const e = process.env;
  if (e.BRAND) c.brand = e.BRAND;
  if (e.TELEGRAM_URL) c.telegram = e.TELEGRAM_URL;
  if (e.ZALO_URL) c.zalo = e.ZALO_URL;
  if (e.BANK_NAME || e.BANK_ACCOUNT || e.BANK_OWNER) {
    c.bank = {
      "Ngân hàng": e.BANK_NAME || "Chưa cập nhật",
      "Số tài khoản": e.BANK_ACCOUNT || "Chưa cập nhật",
      "Chủ tài khoản": e.BANK_OWNER || "Chưa cập nhật",
      "Nội dung": e.BANK_NOTE || "NAP + tên tài khoản"
    };
  }
  return c;
}
const pub = o => ({ code: o.code, link: o.link, qty: o.qty, price: o.price, status: o.status, progress: o.progress });

app.get("/api/data", (req, res) => {
  const c = config();
  const hearts = orders.filter(o => o.status !== "Đã hủy").reduce((a, o) => a + o.qty, 0);
  c.stats = [
    { i: "us", v: nf(orders.length), l: "Đơn đã tạo" },
    { i: "bz", v: nf(hearts), l: "Tim đã đặt" },
    { i: "ck", v: nf(orders.filter(o => o.status === "Hoàn thành").length), l: "Đơn hoàn thành" },
    { i: "st", v: String((c.packs || []).length), l: "Gói có sẵn" }
  ];
  res.json(c);
});

const hits = new Map(); // ip -> [timestamps]
function limited(ip) {
  const now = Date.now(), arr = (hits.get(ip) || []).filter(t => now - t < 3600e3);
  if (arr.length >= 10) { hits.set(ip, arr); return true; }
  arr.push(now); hits.set(ip, arr); return false;
}
const LINK_RE = /^https?:\/\/((www|m|vm|vt)\.)?tiktok\.com\/.+/i;

app.post("/api/orders", (req, res) => {
  const { link, qty } = req.body || {};
  if (typeof link !== "string" || link.length > 300 || !LINK_RE.test(link.trim()))
    return res.status(400).json({ error: "Link TikTok chưa đúng." });
  const pack = (config().packs || []).find(p => p.qty === Number(qty));
  if (!pack) return res.status(400).json({ error: "Gói không hợp lệ." });
  if (limited(req.ip)) return res.status(429).json({ error: "Đặt quá nhiều đơn, thử lại sau 1 giờ." });
  const n = orders.reduce((m, o) => Math.max(m, parseInt(o.code.replace(/\D/g, ""), 10) || 0), 1000) + 1;
  const rec = {
    code: "TN-" + n, link: link.trim(), qty: pack.qty, price: pack.price,
    status: "Chờ xử lý", progress: 8, createdAt: new Date().toISOString()
  };
  orders.unshift(rec); save();
  res.status(201).json(pub(rec));
});

app.get("/api/orders/:code", (req, res) => {
  const o = orders.find(x => x.code.toLowerCase() === String(req.params.code).trim().toLowerCase());
  if (!o) return res.status(404).json({ error: "Không thấy đơn." });
  res.json(pub(o));
});

// Đổi trạng thái đơn: curl -X PATCH .../api/orders/TN-1003 -H "x-admin-key: KEY" -H "Content-Type: application/json" -d '{"status":"Hoàn thành","progress":100}'
app.patch("/api/orders/:code", (req, res) => {
  const key = process.env.ADMIN_KEY || "", got = String(req.get("x-admin-key") || "");
  const ok = key.length > 0 && got.length === key.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(key));
  if (!ok) return res.status(403).json({ error: "Sai khóa." });
  const o = orders.find(x => x.code.toLowerCase() === String(req.params.code).trim().toLowerCase());
  if (!o) return res.status(404).json({ error: "Không thấy đơn." });
  const { status, progress } = req.body || {};
  if (status !== undefined) {
    if (!STATUSES.includes(status)) return res.status(400).json({ error: "Trạng thái: " + STATUSES.join(", ") });
    o.status = status;
    if (status === "Hoàn thành") o.progress = 100;
  }
  if (progress !== undefined) o.progress = Math.max(0, Math.min(100, Number(progress) || 0));
  save();
  res.json(pub(o));
});

app.use(express.static(path.join(__dirname, "public")));
app.listen(process.env.PORT || 3000, () => console.log("chạy tại cổng " + (process.env.PORT || 3000)));
