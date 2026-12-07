const errorHandler = (err, req, res, next) => {
  console.error(err.stack || err);
  const isProd = process.env.NODE_ENV === "production";
  res.status(err.statusCode || 500).json({
    success: false,
    error: isProd ? "Internal server error" : (err.message || "Server Error"),
  });
};

module.exports = errorHandler;
