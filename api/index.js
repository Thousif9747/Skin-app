/**
 * Vercel serverless entry point for the Express backend.
 *
 * The API routes and the login-session check live in server/src/index.js, which
 * exports the Express app without starting a listener when imported. Vercel
 * routes every /api/* request here via vercel.json.
 */
let appPromise = null;

module.exports = async function handler(req, res) {
  if (!appPromise) {
    appPromise = import("../server/src/index.js").then((module) => module.app);
  }
  const app = await appPromise;
  return app(req, res);
};
