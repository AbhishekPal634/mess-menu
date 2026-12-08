import React, { useState, useEffect } from "react";
import { getAllMenus, getDefaultMenuType } from "../services/api";
import MenuItems from "../components/MenuItems";
import Line from "../components/Line";
import { FaCaretRight, FaCaretLeft } from "react-icons/fa";
import PacmanLoader from "react-spinners/PacmanLoader";
import NotificationToggle from "../components/NotificationToggle";
import { applyMenuSeo } from "../utils/seo";

const MEAL_TYPES = ["breakfast", "lunch", "snacks", "dinner"];

const formatMenuDate = (type, dateString) => {
  if (type === "snacks") {
    const today = new Date();
    const day = String(today.getDate()).padStart(2, "0");
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const year = today.getFullYear();
    return `${day}. ${month}. ${year}`;
  }
  const [day, month, year] = (dateString || "").split("-");
  return day && month && year ? `${day}. ${month}. ${year}` : dateString;
};

// Notifications deep-link to /?meal=lunch
const getInitialMenuType = () => {
  const requested = new URLSearchParams(window.location.search).get("meal");
  return MEAL_TYPES.includes(requested) ? requested : getDefaultMenuType();
};

const MenuPage = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [menuData, setMenuData] = useState(null);
  const [allMenus, setAllMenus] = useState(null);

  useEffect(() => {
    fetchAllMenus(getInitialMenuType());
  }, []);

  useEffect(() => {
    if (menuData) {
      applyMenuSeo(menuData, allMenus, formatMenuDate(menuData.type, menuData.date));
    }
  }, [menuData, allMenus]);

  const fetchAllMenus = async (initialType) => {
    try {
      setLoading(true);
      setError(null);
      const menus = await getAllMenus();
      setAllMenus(menus);
      const initialMenu = menus.find((menu) => menu.type === initialType);
      if (initialMenu) {
        setMenuData(initialMenu);
      } else {
        setError("Default menu type not found");
      }
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleNavigation = (type) => {
    if (allMenus) {
      const nextMenu = allMenus.find((menu) => menu.type === type);
      if (nextMenu) {
        setMenuData(nextMenu);
        window.history.replaceState(null, "", `/?meal=${type}`);
      } else {
        setError(`Menu type ${type} not found`);
      }
    }
  };

  const formatDate = (dateString) => formatMenuDate(menuData?.type, dateString);

  const renderNavigation = () => {
    if (!menuData) return null;

    // If menu type is breakfast, align Lunch button to the right
    if (menuData.type === "breakfast") {
      return (
        <div className="flex justify-end">
          <button
            onClick={() => handleNavigation(menuData.next)}
            className="relative flex items-center px-6 py-2 group transition-colors hover:bg-[#2B2B29]/10 rounded-md cursor-pointer"
          >
            <span className="mr-3 font-[Cormorant_Garamond] text-2xl text-[#2B2B29] capitalize">
              {menuData.next}
            </span>
            <FaCaretRight className="absolute right-2 text-2xl text-[#2B2B29] opacity-60 transition-transform group-hover:translate-x-2" />
          </button>
        </div>
      );
    }

    // Default case for other menus
    return (
      <div className="flex items-center justify-between text-lg">
        {menuData.prev && (
          <button
            onClick={() => handleNavigation(menuData.prev)}
            className="relative flex items-center px-6 py-2 group transition-colors hover:bg-[#2B2B29]/10 rounded-md cursor-pointer"
          >
            <FaCaretLeft className="absolute left-2 text-2xl text-[#2B2B29] opacity-60 transition-transform group-hover:-translate-x-2" />
            <span className="ml-3 font-[Cormorant_Garamond] text-2xl text-[#2B2B29] capitalize">
              {menuData.prev}
            </span>
          </button>
        )}

        {menuData.next && (
          <button
            onClick={() => handleNavigation(menuData.next)}
            className="relative flex items-center px-6 py-2 group transition-colors hover:bg-[#2B2B29]/10 rounded-md cursor-pointer"
          >
            <span className="mr-3 font-[Cormorant_Garamond] text-2xl text-[#2B2B29] capitalize">
              {menuData.next}
            </span>
            <FaCaretRight className="absolute right-2 text-2xl text-[#2B2B29] opacity-60 transition-transform group-hover:translate-x-2" />
          </button>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#ECDFCB]">
        <PacmanLoader color="#f9ce8f" size={50} className="my-4" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#ECDFCB]">
        <div className="bg-[#F9F0E1] p-8 rounded-lg shadow-lg">
          <p className="text-2xl font-[Cormorant_Garamond] text-red-600 text-center">
            {error}
          </p>
          <button
            onClick={() => fetchAllMenus(getDefaultMenuType())}
            className="mt-4 px-6 py-2 bg-[#2B2B29]/10 rounded-md hover:bg-[#2B2B29]/20 transition-colors text-[#2B2B29] font-[Cormorant_Garamond]"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!menuData || !allMenus) return null;

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#ECDFCB] p-8">
      <div className="bg-[#F9F0E1] max-w-3xl w-full min-h-[calc(100vh-4rem)] p-4 shadow-lg relative overflow-hidden flex flex-col">
        {/* Decorative corners */}
        <div aria-hidden="true" className="absolute top-0 left-0 w-16 h-16 border-l-2 border-t-2 border-[#2B2B29]/30"></div>
        <div aria-hidden="true" className="absolute top-0 right-0 w-16 h-16 border-r-2 border-t-2 border-[#2B2B29]/30"></div>
        <div aria-hidden="true" className="absolute bottom-0 left-0 w-16 h-16 border-l-2 border-b-2 border-[#2B2B29]/30"></div>
        <div aria-hidden="true" className="absolute bottom-0 right-0 w-16 h-16 border-r-2 border-b-2 border-[#2B2B29]/30"></div>

        {/* Main content wrapper */}
        <main className="flex-1">
          {/* Navigation */}
          <nav aria-label="Meal navigation">{renderNavigation()}</nav>

          {/* Menu Type and Date */}
          <header className="mt-10 flex flex-col items-center justify-center">
            <h1
              data-aeo="meal-heading"
              className="text-[52px] font-[Kaisei_Decol] leading-[1] text-[#2B2B29] capitalize"
            >
              {menuData.type}
            </h1>
            <div className="mt-2 flex items-center gap-3">
              <time
                dateTime={menuData.date}
                className="text-2xl font-[Cormorant_Garamond] font-extralight text-[#2B2B29]"
              >
                {formatDate(menuData.date)}
              </time>
              <NotificationToggle audience="user" align="center" />
            </div>
          </header>

          <Line className="mt-4 w-[90%]" />

          <section aria-label={`${menuData.type} menu items`} data-aeo="meal-items" className="px-4">
            <MenuItems type={menuData.type} menu={menuData.menu} />
          </section>

          <div className="mt-10 mb-2 text-center">
            <div className="inline-block border-t-2 border-b-2 border-[#2B2B29]/30 py-4">
              <p className="font-[Cormorant_Garamond] text-xl text-[#2B2B29]">
                Take all you can eat
              </p>
              <p className="font-[Cormorant_Garamond] text-xl text-[#2B2B29] mt-2">
                Eat all that you take
              </p>
            </div>
          </div>

          <section aria-label="Meal timings and frequently asked questions" className="max-w-xl mx-auto mt-6 px-4 text-center">
            <details className="font-[Cormorant_Garamond] text-[#2B2B29]/80">
              <summary className="cursor-pointer text-base tracking-wide hover:text-[#2B2B29] select-none">
                Meal Timings &amp; FAQ
              </summary>
              <div className="mt-3 text-left text-base space-y-2 border-t border-[#2B2B29]/15 pt-3">
                <p>
                  <strong>What are the daily mess meal timings?</strong> Breakfast starts at 7:30 AM, Lunch at 12:00 PM, and Dinner at 7:30 PM (IST). Special Snacks are served in the afternoon and evening.
                </p>
                <p>
                  <strong>How do I get menu alerts?</strong> Tap the bell icon next to the date to receive a push notification 1 hour before Breakfast, Lunch, or Dinner once updated.
                </p>
              </div>
            </details>
          </section>
        </main>

        {/* Credits */}
        <footer className="mt-auto pt-8 pb-2">
          <p className="text-sm font-[Cormorant_Garamond] text-[#2B2B29]/70 text-center">
            Designed & Developed by{" "}
            <a
              href="https://github.com/Chinmay048"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:underline cursor-pointer"
            >
              Chinmay Soni
            </a>
          </p>
        </footer>
      </div>
    </div>
  );
};

export default MenuPage;
