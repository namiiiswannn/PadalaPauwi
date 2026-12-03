const app = require("../src/app");

module.exports = (req, res) => {
  const requestUrl = new URL(req.url, "http://vercel.local");
  const path = requestUrl.searchParams.get("__pp_path");

  if (
    !path ||
    path.startsWith("/") ||
    path.split("/").some((segment) => segment === "." || segment === "..")
  ) {
    res.status(400).json({ message: "Invalid API route." });
    return;
  }

  requestUrl.searchParams.delete("__pp_path");
  req.url = `/api/${path}${requestUrl.search}`;
  app(req, res);
};
