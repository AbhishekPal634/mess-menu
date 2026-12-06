const jwt = require("jsonwebtoken");

exports.verifyToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  if (!authHeader || typeof authHeader !== "string") {
    return res.status(401).json({ success: false, message: "No authorization header provided" });
  }

  const parts = authHeader.trim().split(" ");
  if (parts.length !== 2 || parts[0].toLowerCase() !== "bearer") {
    return res.status(401).json({ success: false, message: "Invalid authorization header format. Expected 'Bearer <token>'" });
  }

  const token = parts[1];
  if (!token) {
    return res.status(401).json({ success: false, message: "Unauthorized: Token missing" });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
    if (err || !decoded || !decoded.id) {
      return res.status(401).json({ success: false, message: "Unauthorized or expired token" });
    }
    req.userId = decoded.id;
    next();
  });
};
