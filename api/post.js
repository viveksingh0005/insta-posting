const { put } = require("@vercel/blob");

const BASE = "https://graph.facebook.com/v23.0";

async function ig(path, params = {}, method = "GET") {
  const query = new URLSearchParams({ ...params, access_token: process.env.IG_TOKEN });
  const res = await fetch(`${BASE}/${path}?${query}`, { method });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || "Instagram error");
  return data;
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).send("Use POST");
  try {
    const password = (req.headers["x-password"] || "").trim();
    if (password !== (process.env.UPLOAD_PASSWORD || "").trim()) throw new Error("Wrong password");

    const photo = req.body;
    if (!Buffer.isBuffer(photo) || photo.length === 0) throw new Error("No photo selected");

    const caption = decodeURIComponent(req.headers["x-caption"] || "");

    const blob = await put(`photo-${Date.now()}.jpg`, photo, {
      access: "public",
      contentType: "image/jpeg",
    });

    const id = (process.env.IG_USER_ID || "").trim();
    const container = await ig(`${id}/media`, { image_url: blob.url, caption }, "POST");

    let status;
    for (let i = 0; i < 10; i++) {
      status = (await ig(container.id, { fields: "status_code" })).status_code;
      if (status !== "IN_PROGRESS") break;
      await new Promise((r) => setTimeout(r, 2000));
    }
    if (status !== "FINISHED") throw new Error(`Photo not ready: ${status}`);

    await ig(`${id}/media_publish`, { creation_id: container.id }, "POST");
    console.log("Instagram post OK");
    res.status(200).send("Posted to Instagram!");
  } catch (e) {
    console.error(e.message);
    res.status(400).send(e.message || "Something went wrong");
  }
};