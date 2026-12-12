// Small helper for the Instagram API.
// Works with both kinds of tokens:
//  - Instagram Login token (starts with "IGAA")  -> graph.instagram.com
//  - Facebook Login / Page token (starts with "EAA") -> graph.facebook.com
const VERSION = (process.env.IG_API_VERSION || "v23.0").trim();

function token() {
  return (process.env.IG_TOKEN || "").trim();
}

function baseUrl() {
  const host = (process.env.IG_API_HOST || "").trim();
  if (host) return `https://${host}/${VERSION}`;
  return token().startsWith("IG")
    ? `https://graph.instagram.com/${VERSION}`
    : `https://graph.facebook.com/${VERSION}`;
}

// Simple Hinglish hints for the errors people hit most often.
function hint(err) {
  const code = err.code;
  const sub = err.error_subcode;
  const msg = (err.message || "").toLowerCase();
  if (msg.includes("api access blocked") || (code === 200 && msg.includes("blocked"))) {
    return "Meta ne aapke app ka API access block/restrict kiya hai. developers.facebook.com > My Apps > apna app kholo: upar koi red banner / 'App restricted' / 'Data Use Checkup' / 'Verification required' dikh raha ho to use complete karo. App Live mode me hona chahiye aur aapka Instagram account app ke Roles me hona chahiye. Phir naya token bana kar IG_TOKEN update karo.";
  }
  if (code === 190) return "Token expire ya galat hai. Naya long-lived token banao aur Vercel me IG_TOKEN update karo.";
  if (code === 10 || code === 200) return "Token me permission missing hai (instagram_content_publish / instagram_business_content_publish). Token dobara banao aur saari permissions allow karo.";
  if (code === 25 && sub === 2207050) return "Instagram account restricted hai. Instagram app me login karke jo action maang raha hai woh complete karo.";
  if (code === 4 && sub === 2207051) return "Instagram ne spam samajh ke rok diya. Thodi der ruk ke dobara try karo.";
  if (code === 4 || code === 9 || code === 17 || code === 32 || code === 613) return "Rate limit lag gaya (bahut zyada requests). 1 ghante baad try karo.";
  if (code === 100 && sub === 33) return "IG_USER_ID galat hai ya token us account ka nahi hai. Check karo.";
  return "";
}

class IgError extends Error {
  constructor(err, status) {
    const parts = [err.message || `Instagram error (HTTP ${status})`];
    const codes = [err.code != null && `code ${err.code}`, err.error_subcode && `subcode ${err.error_subcode}`].filter(Boolean);
    if (codes.length) parts[0] += ` [${codes.join(", ")}]`;
    const h = hint(err);
    if (h) parts.push(h);
    super(parts.join(" — "));
    this.ig = err;
  }
}

async function ig(path, params = {}, method = "GET") {
  const all = { ...params, access_token: token() };
  let res;
  if (method === "GET") {
    res = await fetch(`${baseUrl()}/${path}?${new URLSearchParams(all)}`);
  } else {
    // Send params in the body so the token and caption don't end up in URLs/logs.
    res = await fetch(`${baseUrl()}/${path}`, {
      method,
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(all),
    });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    const err = data.error || {};
    console.error("Instagram API error", res.status, JSON.stringify({ ...err, path }));
    throw new IgError(err, res.status);
  }
  return data;
}

function checkEnv() {
  const missing = ["IG_TOKEN", "IG_USER_ID", "UPLOAD_PASSWORD"].filter((k) => !(process.env[k] || "").trim());
  if (missing.length) throw new Error(`Vercel me ye env variables set nahi hain: ${missing.join(", ")}`);
}

module.exports = { ig, baseUrl, checkEnv };
