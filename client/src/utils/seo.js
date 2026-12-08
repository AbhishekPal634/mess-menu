const SCHEMA_ELEMENT_ID = "dynamic-seo-schema";

const MEAL_TIMINGS = {
  breakfast: "7:30 AM IST",
  lunch: "12:00 PM IST",
  snacks: "Afternoon & Evening",
  dinner: "7:30 PM IST",
};

const capitalize = (str = "") =>
  str ? str.charAt(0).toUpperCase() + str.slice(1) : "";

function upsertMeta(selector, attrs) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement("meta");
    document.head.appendChild(el);
  }
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
}

function upsertLink(rel, href) {
  let el = document.head.querySelector(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", rel);
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

function setJsonLd(schema) {
  let script = document.getElementById(SCHEMA_ELEMENT_ID);
  if (!script) {
    script = document.createElement("script");
    script.id = SCHEMA_ELEMENT_ID;
    script.type = "application/ld+json";
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(schema);
}

export function applyPageSeo({
  title,
  description,
  canonicalUrl,
  noindex = false,
  schema = null,
}) {
  if (title) {
    document.title = title;
    upsertMeta('meta[property="og:title"]', { property: "og:title", content: title });
    upsertMeta('meta[name="twitter:title"]', { name: "twitter:title", content: title });
  }

  if (description) {
    upsertMeta('meta[name="description"]', { name: "description", content: description });
    upsertMeta('meta[property="og:description"]', {
      property: "og:description",
      content: description,
    });
    upsertMeta('meta[name="twitter:description"]', {
      name: "twitter:description",
      content: description,
    });
  }

  upsertMeta('meta[name="robots"]', {
    name: "robots",
    content: noindex
      ? "noindex, nofollow"
      : "index, follow, max-snippet:-1, max-image-preview:large",
  });

  if (canonicalUrl) {
    upsertLink("canonical", canonicalUrl);
    upsertMeta('meta[property="og:url"]', { property: "og:url", content: canonicalUrl });
  }

  if (schema) {
    setJsonLd(schema);
  }
}

function extractItemNames(menuDoc) {
  if (!menuDoc || !Array.isArray(menuDoc.menu)) return [];
  if (menuDoc.type === "snacks") {
    return menuDoc.menu
      .flatMap((cat) => (cat.items || []).map((i) => `${i.name} (₹${i.price})`))
      .filter(Boolean);
  }
  return menuDoc.menu.map((item) => String(item).trim()).filter(Boolean);
}

function toMenuSection(menuDoc) {
  const title = capitalize(menuDoc.type);
  if (menuDoc.type === "snacks") {
    return {
      "@type": "MenuSection",
      name: "Special Snacks",
      hasMenuSection: (menuDoc.menu || []).map((cat) => ({
        "@type": "MenuSection",
        name: cat.categoryName,
        hasMenuItem: (cat.items || []).map((item) => ({
          "@type": "MenuItem",
          name: String(item.name || "").trim(),
          offers: {
            "@type": "Offer",
            price: Number(item.price) || 0,
            priceCurrency: "INR",
          },
        })),
      })),
    };
  }

  return {
    "@type": "MenuSection",
    name: `${title} (${menuDoc.date || "Today"})`,
    hasMenuItem: extractItemNames(menuDoc).map((name) => ({
      "@type": "MenuItem",
      name,
    })),
  };
}

export function applyMenuSeo(menuData, allMenus, formattedDate) {
  if (!menuData) return;

  const origin = window.location.origin;
  const mealTitle = capitalize(menuData.type);
  const currentNames = extractItemNames(menuData);
  const previewText = currentNames.slice(0, 6).join(", ");
  const hasMore = currentNames.length > 6 ? ` +${currentNames.length - 6} more` : "";

  const title = `${mealTitle} Menu (${formattedDate}) — Mess Menu`;
  const description = previewText
    ? `${mealTitle} mess menu for ${formattedDate} (${MEAL_TIMINGS[menuData.type] || ""}): ${previewText}${hasMore}.`
    : `Check today's ${mealTitle} mess menu for ${formattedDate}.`;

  const canonicalUrl = `${origin}/?meal=${menuData.type}`;

  const menuSections = Array.isArray(allMenus)
    ? allMenus.map(toMenuSection)
    : [toMenuSection(menuData)];

  const allMealsSummary = Array.isArray(allMenus)
    ? allMenus
        .filter((m) => m.type !== "snacks")
        .map((m) => `${capitalize(m.type)} (${m.date}): ${extractItemNames(m).join(", ")}`)
        .join(". ")
    : `${mealTitle}: ${currentNames.join(", ")}`;

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        name: title,
        description,
        url: canonicalUrl,
        inLanguage: "en-IN",
        speakable: {
          "@type": "SpeakableSpecification",
          cssSelector: ["[data-aeo='meal-heading']", "[data-aeo='meal-items']"],
        },
      },
      {
        "@type": "Menu",
        name: "Daily Campus Mess Menu",
        url: `${origin}/`,
        inLanguage: "en-IN",
        hasMenuSection: menuSections,
      },
      {
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: `What is on the ${menuData.type} mess menu for ${formattedDate}?`,
            acceptedAnswer: {
              "@type": "Answer",
              text: currentNames.length
                ? `${mealTitle} (${MEAL_TIMINGS[menuData.type] || "Daily"}) includes: ${currentNames.join(", ")}.`
                : `${mealTitle} menu details are available on the Mess Menu page.`,
            },
          },
          {
            "@type": "Question",
            name: "What are all the meals on the mess menu today?",
            acceptedAnswer: {
              "@type": "Answer",
              text: allMealsSummary || "Breakfast, Lunch, Special Snacks, and Dinner are served daily.",
            },
          },
          {
            "@type": "Question",
            name: "What are the mess meal timings?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Breakfast is served at 7:30 AM IST, Lunch at 12:00 PM IST, Dinner at 7:30 PM IST, and Special Snacks are available in the afternoon and evening.",
            },
          },
          {
            "@type": "Question",
            name: "How do I get notified before each meal?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Click the notification bell icon next to the date on the Mess Menu page and turn on notifications to receive a push alert 1 hour before Breakfast, Lunch, or Dinner.",
            },
          },
        ],
      },
    ],
  };

  applyPageSeo({
    title,
    description,
    canonicalUrl,
    noindex: false,
    schema,
  });
}
