import { randomBytes, createHash } from "node:crypto";
import User from "../models/User.js";
import jwt from "jsonwebtoken";
import { Session, RevokedToken } from "../models/Session.js";

const week = 7 * 24 * 3600000,
  lifetime = 20 * 60000;
const digest = (value) => createHash("sha256").update(value).digest("hex");
const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  path: "/",
});
export const requestToken = (req) =>
  req.cookies?.jwt || req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
function issue(res, session) {
  const token = jwt.sign(
    { userId: String(session.user), sid: String(session._id) },
    process.env.JWT_SECRET_KEY,
    { algorithm: "HS256", expiresIn: "20m" },
  );
  res.cookie("jwt", token, { ...cookieOptions(), maxAge: lifetime });
  return token;
}
export async function signIn(res, user) {
  const refresh = randomBytes(32).toString("hex");
  const session = await Session.create({
    user: user._id,
    refreshHash: digest(refresh),
    expiresAt: new Date(Date.now() + week),
  });
  res.cookie("iochat_refresh", refresh, { ...cookieOptions(), maxAge: week });
  return issue(res, session);
}
export async function refresh(req, res) {
  const secret = req.cookies?.iochat_refresh;
  const session =
    typeof secret === "string" &&
    (await Session.findOne({
      refreshHash: digest(secret),
      expiresAt: { $gt: new Date() },
    }));
  if (
    !session ||
    !(await User.exists({
      _id: session.user,
      deletionRequested: { $ne: true },
    }))
  )
    return res.status(401).json({ message: "Sign in again." });
  res.json({ token: issue(res, session) });
}
export async function active(token, decoded) {
  if (decoded.sid)
    return Session.exists({
      _id: decoded.sid,
      user: decoded.userId,
      expiresAt: { $gt: new Date() },
    });
  return !(await RevokedToken.exists({ _id: digest(token) }));
}
export async function signOut(req, res) {
  const secret = req.cookies?.iochat_refresh;
  if (typeof secret === "string")
    await Session.deleteOne({ refreshHash: digest(secret) });
  const token = requestToken(req);
  if (token) {
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET_KEY, {
        algorithms: ["HS256"],
      });
    } catch {
      /* Cookie may already have expired. */
    }
    if (decoded?.sid)
      await Session.deleteOne({ _id: decoded.sid, user: decoded.userId });
    else if (decoded?.exp)
      await RevokedToken.updateOne(
        { _id: digest(token) },
        { $set: { expiresAt: new Date(decoded.exp * 1000) } },
        { upsert: true },
      );
  }
  res.clearCookie("jwt", cookieOptions());
  res.clearCookie("iochat_refresh", cookieOptions());
  res.json({ success: true, message: "Logout successful" });
}
