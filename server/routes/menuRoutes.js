const express = require("express");
const router = express.Router();
const {
  getAllMenus,
  getMenu,
  updateMenu,
  getAeoFeed,
} = require("../controllers/menuController.js");
const { verifyToken } = require("../middleware/authMiddleware");

router.get("/all", getAllMenus); // Get all menus
router.get("/aeo", getAeoFeed); // Answer Engine Optimization structured feed
router.get("/:type", getMenu);
router.put("/:type", verifyToken, updateMenu);

module.exports = router;
