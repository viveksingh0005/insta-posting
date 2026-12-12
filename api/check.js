// Connection check: tells you if the token + account can post, without posting anything.
const { ig, baseUrl, checkEnv } = require("../lib/ig");

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).send("Use POST");
  try {
    checkEnv();
    const password = (req.headers["x-password"] || "").trim();
    if (password !== process.env.UPLOAD_PASSWORD.trim()) throw new Error("Wrong password");

    const id = process.env.IG_USER_ID.trim();
    const acct = await ig(id, { fields: "id,username" });
    let limit = "";
    try {
      const l = await ig(`${id}/content_publishing_limit`, { fields: "quota_usage,config" });
      const d = (l.data || [])[0];
      if (d) limit = ` Aaj ke posts: ${d.quota_usage}/${d.config?.quota_total ?? "?"}.`;
    } catch (e) {
      limit = ` (Publishing limit check fail: ${e.message})`;
    }
    res.status(200).send(`Connection OK ✅ @${acct.username || acct.id} (${baseUrl()}).${limit}`);
  } catch (e) {
    res.status(400).send(e.message || "Something went wrong");
  }
};
