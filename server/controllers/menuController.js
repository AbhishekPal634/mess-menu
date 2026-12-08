const {
  cache,
  getCacheKey,
  clearExpiredCache,
  invalidateMenuCache,
  CACHE_DURATION,
} = require("../utils/cache");
const Menu = require("../models/menuModel");
const { MEALS } = require("../config/notifications");
const { IST_OFFSET_MS, formatTime12, istDateStr } = require("../utils/time");

const VALID_MEAL_TYPES = ["breakfast", "lunch", "snacks", "dinner"];

const getCurrentIstMeal = (now = Date.now()) => {
  const ist = new Date(now + IST_OFFSET_MS);
  const time = ist.getUTCHours() * 100 + ist.getUTCMinutes();
  if (time > 2200 || time <= 930) return "breakfast";
  if (time > 930 && time <= 1400) return "lunch";
  if (time > 1400 && time <= 1900) return "snacks";
  return "dinner";
};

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

const getAeoFeed = async (req, res) => {
  try {
    clearExpiredCache();

    const cacheKey = getCacheKey("all");
    let allMenus = cache.get(cacheKey);

    if (!allMenus) {
      const menus = await Menu.find({}).sort({ type: 1 }).lean();
      if (!menus || menus.length === 0) {
        return res.status(404).json({ success: false, error: "No menus found" });
      }
      allMenus = menus.map((menu) => ({
        type: menu.type,
        menu: menu.items,
        date: menu.date,
        ...getNavigation(menu.type),
      }));
      cache.set(cacheKey, allMenus, CACHE_DURATION);
    }

    const clientUrl = (process.env.CLIENT_URL || "http://localhost:5173").replace(/\/$/, "");
    const activeMeal = getCurrentIstMeal();
    const todayIst = istDateStr();

    const formatNames = (m) => {
      if (m.type === "snacks") {
        return (m.menu || []).flatMap((c) =>
          (c.items || []).map((i) => `${String(i.name || "").trim()} (₹${Number(i.price) || 0})`)
        );
      }
      return (m.menu || []).map((i) => String(i).trim()).filter(Boolean);
    };

    const schedule = Object.fromEntries(
      Object.entries(MEALS).map(([k, cfg]) => [k, `${formatTime12(cfg.start)} IST`])
    );

    const summaries = {};
    const faqEntities = [];

    for (const m of allMenus) {
      const label = m.type.charAt(0).toUpperCase() + m.type.slice(1);
      const itemsList = formatNames(m);
      const summaryText = itemsList.length
        ? `${label} (${m.date}) includes: ${itemsList.join(", ")}.`
        : `${label} (${m.date}) has no items listed yet.`;

      summaries[m.type] = {
        date: m.date,
        timing: schedule[m.type] || "Afternoon & Evening",
        url: `${clientUrl}/?meal=${m.type}`,
        items: itemsList,
        summary: summaryText,
      };

      faqEntities.push({
        "@type": "Question",
        name: `What is on the ${m.type} mess menu?`,
        acceptedAnswer: {
          "@type": "Answer",
          text: summaryText,
        },
      });
    }

    faqEntities.push({
      "@type": "Question",
      name: "What are the daily mess meal timings?",
      acceptedAnswer: {
        "@type": "Answer",
        text: `Breakfast starts at ${schedule.breakfast}, Lunch at ${schedule.lunch}, and Dinner at ${schedule.dinner}. Special Snacks are served in the afternoon and evening.`,
      },
    });

    res.json({
      success: true,
      dateIST: todayIst,
      activeMeal,
      schedule,
      summaries,
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Menu",
            name: "Daily Campus Mess Menu",
            url: `${clientUrl}/`,
            inLanguage: "en-IN",
            hasMenuSection: allMenus.map((m) =>
              m.type === "snacks"
                ? {
                    "@type": "MenuSection",
                    name: "Special Snacks",
                    hasMenuSection: (m.menu || []).map((cat) => ({
                      "@type": "MenuSection",
                      name: cat.categoryName,
                      hasMenuItem: (cat.items || []).map((i) => ({
                        "@type": "MenuItem",
                        name: String(i.name || "").trim(),
                        offers: {
                          "@type": "Offer",
                          price: Number(i.price) || 0,
                          priceCurrency: "INR",
                        },
                      })),
                    })),
                  }
                : {
                    "@type": "MenuSection",
                    name: `${m.type.charAt(0).toUpperCase() + m.type.slice(1)} (${m.date})`,
                    hasMenuItem: formatNames(m).map((name) => ({
                      "@type": "MenuItem",
                      name,
                    })),
                  }
            ),
          },
          {
            "@type": "FAQPage",
            mainEntity: faqEntities,
          },
        ],
      },
    });
  } catch (error) {
    console.error("Get AEO Feed Error:", error);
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
  getAeoFeed,
};
