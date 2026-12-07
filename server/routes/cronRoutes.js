const express = require("express");
const router = express.Router();
const { runTick } = require("../controllers/cronController");

// Vercel Cron sends GET; external schedulers (cron-job.org etc.) can use either.
router.get("/tick", runTick);
router.post("/tick", runTick);

module.exports = router;
