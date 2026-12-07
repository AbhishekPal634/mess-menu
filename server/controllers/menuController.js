const {
  cache,
  getCacheKey,
  clearExpiredCache,
  invalidateMenuCache,
  CACHE_DURATION,
} = require("../utils/cache");
const Menu = require("../models/menuModel");

const VALID_MEAL_TYPES = ["breakfast", "lunch", "snacks", "dinner"];

const getNavigation = (currentType) => {
  const sequence = ["breakfast", "lunch", "snacks", "dinner"];
  const currentIndex = sequence.indexOf(currentType);

  let prev = null;
  let next = null;

  if (currentIndex > 0) prev = sequence[currentIndex - 1];
  if (currentIndex < sequence.length - 1) next = sequence[currentIndex + 1];

  return { prev, next };
};

const getAllMenus = async (req, res) => {
  try {
    clearExpiredCache();

    const cacheKey = getCacheKey("all");
    let allMenus = cache.get(cacheKey);

    if (!allMenus) {
      const menus = await Menu.find({}).sort({ type: 1 });

      if (!menus || menus.length === 0) {
        return res.status(404).json({
          success: false,
          error: "No menus found",
        });
      }

      allMenus = menus.map((menu) => ({
        type: menu.type,
        menu: menu.items,
        date: menu.date,
        ...getNavigation(menu.type),
      }));

      cache.set(cacheKey, allMenus, CACHE_DURATION);

      allMenus.forEach((menu) => {
        cache.set(getCacheKey(menu.type), menu, CACHE_DURATION);
      });
    }

    res.json(allMenus);
  } catch (error) {
    console.error("Get All Menus Error:", error);
    res.status(500).json({
      success: false,
      error: "Internal server error",
    });
  }
};

const getMenu = async (req, res) => {
  try {
    clearExpiredCache();
    const requestedType = (req.params.type || "").toLowerCase().trim();

    if (!VALID_MEAL_TYPES.includes(requestedType)) {
      return res.status(400).json({ success: false, error: "Invalid menu type" });
    }

    const allMenus = cache.get(getCacheKey("all"));
    if (allMenus) {
      const menuData = allMenus.find((m) => m.type === requestedType);
      if (menuData) {
        return res.json(menuData);
      }
    }

    const cacheKey = getCacheKey(requestedType);
    let menuData = cache.get(cacheKey);

    if (!menuData) {
      const menu = await Menu.findOne({ type: requestedType });

      if (!menu) {
        return res.status(404).json({
          success: false,
          error: "Menu not found",
        });
      }

      menuData = {
        type: requestedType,
        menu: menu.items,
        date: menu.date,
        ...getNavigation(requestedType),
      };

      cache.set(cacheKey, menuData, CACHE_DURATION);
    }

    res.json(menuData);
  } catch (error) {
    console.error("Get Menu Error:", error);
    res.status(500).json({
      success: false,
      error: "Internal server error",
    });
  }
};

const updateMenu = async (req, res) => {
  try {
    const type = (req.params.type || "").toLowerCase().trim();

    if (!VALID_MEAL_TYPES.includes(type)) {
      return res.status(400).json({ success: false, error: "Invalid menu type" });
    }

    const { menu: items, date } = req.body || {};

    if (!items && !date) {
      return res.status(400).json({
        success: false,
        error: "No update data provided",
      });
    }

    if (items !== undefined && !Array.isArray(items)) {
      return res.status(400).json({
        success: false,
        error: "Menu items must be an array",
      });
    }

    if (date !== undefined && (typeof date !== "string" || !/^\d{2}-\d{2}-\d{4}$/.test(date.trim()))) {
      return res.status(400).json({
        success: false,
        error: "Date must be a string in dd-mm-yyyy format",
      });
    }

    let menu = await Menu.findOne({ type });

    if (!menu) {
      return res.status(404).json({
        success: false,
        error: "Menu not found",
      });
    }

    if (items !== undefined) menu.items = items;
    if (date !== undefined) menu.date = date.trim();

    await menu.save();

    const updatedMenu = {
      type,
      menu: menu.items,
      date: menu.date,
      ...getNavigation(type),
    };

    invalidateMenuCache();

    res.json({
      success: true,
      message: "Menu updated successfully",
      menu: updatedMenu,
    });
  } catch (error) {
    console.error("Update Menu Error:", error);
    res.status(500).json({
      success: false,
      error: "Internal server error",
    });
  }
};

module.exports = {
  getAllMenus,
  getMenu,
  updateMenu,
};
