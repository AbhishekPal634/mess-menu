const User = require("../models/User");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");

const generateTokens = (user) => {
  const accessToken = jwt.sign(
    { id: user._id, role: user.role || "admin" },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "24h",
    }
  );
  const refreshToken = jwt.sign(
    { id: user._id, role: user.role || "admin" },
    process.env.REFRESH_TOKEN_SECRET,
    {
      expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || "7d",
    }
  );
  return { accessToken, refreshToken };
};

const getCookieOptions = () => {
  const isProd = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "Strict" : "Lax",
  };
};

exports.register = async (req, res) => {
  try {
    const { username, password, adminKey } = req.body || {};

    if (!username || typeof username !== "string" || username.trim().length < 3) {
      return res.status(400).json({ success: false, error: "Username must be at least 3 characters long" });
    }

    if (!password || typeof password !== "string" || password.length < 6) {
      return res.status(400).json({ success: false, error: "Password must be at least 6 characters long" });
    }

    // Protection against unauthorized registration
    const userCount = await User.countDocuments();
    if (userCount > 0) {
      const serverKey = process.env.ADMIN_REGISTRATION_KEY;
      const clientKey = req.headers["x-admin-key"] || adminKey;
      
      let authorizedByToken = false;
      const authHeader = req.headers["authorization"];
      if (authHeader && typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
        try {
          const decoded = jwt.verify(authHeader.split(" ")[1], process.env.JWT_SECRET);
          if (decoded && decoded.id) authorizedByToken = true;
        } catch (_) {}
      }

      if (!authorizedByToken && (!serverKey || clientKey !== serverKey)) {
        return res.status(403).json({
          success: false,
          error: "Registration is restricted. Admin authorization required.",
        });
      }
    }

    const cleanUsername = username.trim().toLowerCase();
    const existing = await User.findOne({ username: cleanUsername });
    if (existing) {
      return res.status(400).json({ success: false, error: "Username already exists" });
    }

    const user = new User({ username: cleanUsername, password, role: "admin" });
    await user.save();
    res.status(201).json({ success: true, message: "Admin user registered successfully" });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ success: false, error: "Registration failed" });
  }
};

exports.login = async (req, res) => {
  try {
    const { username, password } = req.body || {};

    if (!username || typeof username !== "string" || !password || typeof password !== "string") {
      return res.status(400).json({ success: false, error: "Username and password required" });
    }

    const cleanUsername = username.trim().toLowerCase();
    const user = await User.findOne({ username: cleanUsername });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ success: false, error: "Invalid credentials" });
    }

    const { accessToken, refreshToken } = generateTokens(user);
    user.refreshToken = refreshToken;
    await user.save();

    res.cookie("jwt", refreshToken, getCookieOptions());
    res.json({ success: true, accessToken });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ success: false, error: "Login failed" });
  }
};

exports.refreshToken = async (req, res) => {
  const refreshToken = req.cookies.jwt;
  if (!refreshToken) {
    return res.status(403).json({ success: false, error: "No refresh token provided" });
  }

  try {
    const decoded = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET);
    const user = await User.findById(decoded.id);
    if (!user || user.refreshToken !== refreshToken) {
      return res.status(403).json({ success: false, error: "Invalid refresh token" });
    }

    const { accessToken, refreshToken: newRefreshToken } = generateTokens(user);
    user.refreshToken = newRefreshToken;
    await user.save();

    res.cookie("jwt", newRefreshToken, getCookieOptions());
    res.json({ success: true, accessToken });
  } catch (err) {
    res.status(403).json({ success: false, error: "Invalid or expired token" });
  }
};

exports.logout = async (req, res) => {
  try {
    const refreshToken = req.cookies.jwt;
    if (refreshToken) {
      const user = await User.findOne({ refreshToken });
      if (user) {
        user.refreshToken = null;
        await user.save();
      }
    }
    res.clearCookie("jwt", getCookieOptions());
    res.status(200).json({ success: true, message: "Logged out successfully" });
  } catch (err) {
    console.error("Logout error:", err);
    res.status(500).json({ success: false, error: "Logout failed" });
  }
};
