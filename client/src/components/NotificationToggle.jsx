import React, { useEffect, useRef, useState } from "react";
import { FaBell, FaBellSlash } from "react-icons/fa";
import {
  MEALS,
  disablePush,
  enablePush,
  getSubscriptionState,
  isBrowserPushCapable,
  isPushSupported,
  loadPrefs,
  needsIosInstall,
  resolveVapidKey,
  updatePrefs,
} from "../services/push";

/**
 * Bell button + small panel.
 *  audience="user"  -> "menu is up" notifications for students
 *  audience="admin" -> "update the menu" reminders for the mess admin
 */
const NotificationToggle = ({ audience = "user", align = "right", className = "" }) => {
  const [open, setOpen] = useState(false);
  const [supported, setSupported] = useState(() => isPushSupported());
  const [subscribed, setSubscribed] = useState(false);
  const [prefs, setPrefs] = useState(loadPrefs());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const panelRef = useRef(null);

  const iosHint = !supported && typeof window !== "undefined" && needsIosInstall();

  useEffect(() => {
    let active = true;
    if (isPushSupported()) {
      getSubscriptionState().then((s) => active && setSubscribed(s.subscribed));
    } else if (isBrowserPushCapable()) {
      resolveVapidKey().then((key) => {
        if (!active || !key) return;
        setSupported(true);
        getSubscriptionState().then((s) => active && setSubscribed(s.subscribed));
      });
    }
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e) => panelRef.current && !panelRef.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  if (!supported && !iosHint) return null; // unsupported browser: don't show a dead button

  const run = async (fn) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e.response?.data?.error || e.message || "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const turnOn = () =>
    run(async () => {
      await enablePush({ audience, prefs });
      setSubscribed(true);
    });

  const turnOff = () =>
    run(async () => {
      await disablePush();
      setSubscribed(false);
    });

  const toggleMeal = (meal) =>
    run(async () => {
      const next = { ...prefs, [meal]: !prefs[meal] };
      setPrefs(next);
      await updatePrefs(next);
    });

  const title = audience === "admin" ? "Menu update reminders" : "Menu notifications";
  const blurb =
    audience === "admin"
      ? "Get reminded until you update each meal's menu."
      : "Get a notification an hour before each meal, once the menu is up.";

  return (
    <div ref={panelRef} className={`relative ${className}`}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={title}
        title={title}
        className="flex items-center justify-center w-10 h-10 rounded-full bg-[#2B2B29]/10 hover:bg-[#2B2B29]/20 text-[#2B2B29] transition-colors cursor-pointer"
      >
        {subscribed ? <FaBell /> : <FaBellSlash className="opacity-60" />}
      </button>

      {open && (
        <div className={`absolute mt-2 w-[min(18rem,calc(100vw-4rem))] z-50 ${align === "center" ? "left-1/2 -translate-x-1/2" : "right-0"} bg-white rounded-lg shadow-xl border border-[#2B2B29]/10 p-4 text-left font-[Cormorant_Garamond] text-[#2B2B29]`}>
          <h2 className="text-xl font-semibold">{title}</h2>
          <p className="text-base text-[#2B2B29]/70 mt-1">{blurb}</p>

          {iosHint ? (
            <p className="mt-3 text-base bg-[#ECDFCB]/60 rounded-md p-3">
              On iPhone, tap <b>Share → Add to Home Screen</b>, then open Mess Menu from your home screen to enable
              notifications.
            </p>
          ) : subscribed ? (
            <>
              <div className="mt-3 space-y-1">
                {MEALS.map((m) => (
                  <label key={m} className="flex items-center justify-between py-1 text-lg capitalize cursor-pointer">
                    {m}
                    <input
                      type="checkbox"
                      className="w-5 h-5 accent-[#2B2B29] cursor-pointer"
                      checked={!!prefs[m]}
                      disabled={busy}
                      onChange={() => toggleMeal(m)}
                    />
                  </label>
                ))}
              </div>
              <button
                onClick={turnOff}
                disabled={busy}
                className="mt-3 w-full py-2 rounded-md border-2 border-[#2B2B29] text-lg hover:bg-[#2B2B29]/10 disabled:opacity-50 cursor-pointer"
              >
                Turn off notifications
              </button>
            </>
          ) : (
            <button
              onClick={turnOn}
              disabled={busy}
              className="mt-3 w-full py-2 rounded-md bg-[#2B2B29] text-[#ECDFCB] text-lg hover:bg-[#2B2B29]/90 disabled:opacity-50 cursor-pointer"
            >
              {busy ? "Enabling…" : "Turn on notifications"}
            </button>
          )}

          {error && <p className="mt-2 text-base text-red-600">{error}</p>}
        </div>
      )}
    </div>
  );
};

export default NotificationToggle;
