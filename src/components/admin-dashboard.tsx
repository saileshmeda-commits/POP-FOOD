"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  formatMoney,
  PAYMENT_STATUS_LABELS,
  type AppConfigRecord,
  type DaySetting,
  type OrderRecord,
} from "@/lib/menu";

export function AdminDashboard() {
  const [settings, setSettings] = useState<DaySetting[]>([]);
  const [isBookingOpen, setIsBookingOpen] = useState(true);
  const [weeklyMenuImage, setWeeklyMenuImage] = useState<string | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showLogin, setShowLogin] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filterDay, setFilterDay] = useState<string>("");
  const [filterMealType, setFilterMealType] = useState<string>("");

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        setLoading(true);
        const [settingsResponse, ordersResponse] = await Promise.all([
          fetch("/api/settings", { cache: "no-store" }),
          fetch("/api/orders?status=AwaitingVerification", { cache: "no-store" }),
        ]);

        const settingsData = (await settingsResponse.json()) as {
          settings?: DaySetting[];
          config?: AppConfigRecord;
          error?: string;
        };
        const ordersData = (await ordersResponse.json()) as {
          orders?: OrderRecord[];
          error?: string;
        };

        if (!settingsResponse.ok) {
          throw new Error(settingsData.error ?? "Unable to load day settings.");
        }

        if (!ordersResponse.ok) {
          throw new Error(ordersData.error ?? "Unable to load verification orders.");
        }

        if (!active) {
          return;
        }

        setSettings(settingsData.settings ?? []);
        if (settingsData.config) {
          setIsBookingOpen(settingsData.config.isBookingOpen);
          setWeeklyMenuImage(settingsData.config.weeklyMenuImage ?? null);
        }
        setOrders(ordersData.orders ?? []);
      } catch (loadError) {
        if (active) {
          const msg = loadError instanceof Error ? loadError.message : "Unable to load the admin dashboard.";
          if (msg && msg.toLowerCase().includes("unauthor")) {
            setShowLogin(true);
            setError(null);
          } else {
            setError(msg);
          }
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadDashboard();

    return () => {
      active = false;
    };
  }, []);

  function toggleSetting(dayName: string, key: "isHoliday" | "isNonVegAvailable") {
    setMessage(null);
    setSettings((current) =>
      current.map((day) => {
        if (day.dayName !== dayName) {
          return day;
        }

        return {
          ...day,
          [key]: !day[key],
        };
      }),
    );
  }

  async function saveSettings() {
    setSavingSettings(true);
    setMessage(null);
    setError(null);

    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ settings, isBookingOpen, weeklyMenuImage }),
      });

      const data = (await response.json()) as { settings?: DaySetting[];
          config?: AppConfigRecord; error?: string };

      if (!response.ok || !data.settings) {
        throw new Error(data.error ?? "Unable to save settings.");
      }

      setSettings(data.settings);
      setMessage("Weekly menu updated successfully.");
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : "Unable to save settings.",
      );
    } finally {
      setSavingSettings(false);
    }
  }

  async function approveOrder(orderId: number) {
    setApprovingId(orderId);
    setMessage(null);
    setError(null);

    try {
      const response = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          paymentStatus: "Verified",
        }),
      });

      const data = (await response.json()) as { order?: OrderRecord; error?: string };

      if (!response.ok || !data.order) {
        throw new Error(data.error ?? "Unable to verify the order.");
      }

      setOrders((current) => current.filter((order) => order.id !== orderId));
      setMessage(`Order #${orderId} has been verified.`);
    } catch (approveError) {
      setError(
        approveError instanceof Error
          ? approveError.message
          : "Unable to verify the order.",
      );
    } finally {
      setApprovingId(null);
    }
  }

  async function handleExport(status?: string) {
    setMessage(null);
    setError(null);

    try {
      const url = status ? `/api/export?status=${encodeURIComponent(status)}` : "/api/export";
      const res = await fetch(url);
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const urlObj = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = urlObj;
      a.download = `orders${status ? `-${status}` : ""}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(urlObj);
      setMessage("CSV exported successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <main className="px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <header className="rounded-[2rem] border border-white/70 bg-slate-950 p-6 text-white shadow-[0_24px_80px_rgba(15,23,42,0.16)]">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl space-y-3">
              <p className="text-sm font-semibold uppercase tracking-[0.3em] text-amber-300">
                HR Admin Dashboard
              </p>
              <h1 className="display-font text-4xl font-semibold sm:text-5xl">
                Control the weekly menu and verify payments.
              </h1>
              <p className="max-w-2xl text-base leading-7 text-slate-300">
                Mark holidays, enable Non-Veg on selected days, and approve employee
                transfers after checking the submitted UTR.
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex w-fit items-center justify-center rounded-full border border-white/20 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/15"
            >
              Employee Portal
            </Link>
          </div>
        </header>

        {message ? (
          <section className="rounded-3xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-700">
            {message}
          </section>
        ) : null}

        {showLogin ? (
          <section className="rounded-3xl border border-slate-200 bg-white p-6 text-sm text-slate-800">
            <h3 className="mb-2 text-base font-semibold">Admin login</h3>
            <p className="mb-4 text-sm text-slate-500">Enter the admin password to access the dashboard.</p>
            <div className="flex gap-2">
              <input
                type="password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Password"
                className="rounded-md border px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={async () => {
                  setLoggingIn(true);
                  setLoginError(null);
                  try {
                    const res = await fetch("/api/admin/login", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ password: adminPassword }),
                    });

                    if (!res.ok) {
                      const data = await res.json().catch(() => ({} as any));
                      throw new Error(data.error ?? "Invalid password");
                    }

                    setShowLogin(false);
                    setAdminPassword("");
                    setLoginError(null);
                    // reload dashboard data
                    setLoading(true);
                    setError(null);
                    setMessage("Logged in successfully.");
                    void (async () => {
                      try {
                        const [sRes, oRes] = await Promise.all([
                          fetch("/api/settings", { cache: "no-store" }),
                          fetch("/api/orders?status=AwaitingVerification", { cache: "no-store" }),
                        ]);
                        const sData = await sRes.json().catch(() => ({} as any));
                        const oData = await oRes.json().catch(() => ({} as any));
                        if (sRes.ok) setSettings(sData.settings ?? []);
                        if (sData.config) {
                          setIsBookingOpen(sData.config.isBookingOpen);
                          setWeeklyMenuImage(sData.config.weeklyMenuImage ?? null);
                        }
                        if (oRes.ok) setOrders(oData.orders ?? []);
                      } catch (e) {
                        /* ignore */
                      } finally {
                        setLoading(false);
                      }
                    })();
                  } catch (e) {
                    setLoginError(e instanceof Error ? e.message : String(e));
                  } finally {
                    setLoggingIn(false);
                  }
                }}
                disabled={loggingIn}
                className="inline-flex items-center justify-center rounded-full bg-slate-950 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {loggingIn ? "Signing in..." : "Sign in"}
              </button>
            </div>
            {loginError ? <p className="mt-2 text-sm text-rose-600">{loginError}</p> : null}
          </section>
        ) : null}

        {error ? (
          <section className="rounded-3xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-700">
            {error}
          </section>
        ) : null}

        <section className="grid gap-6 lg:grid-cols-[1.2fr_0.9fr]">
          <section className="rounded-[2rem] border border-white/70 bg-white/85 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.3em] text-slate-400">
                  Weekly configuration
                </p>
                <h2 className="display-font mt-2 text-2xl font-semibold text-slate-950">
                  Upcoming week controls
                </h2>
              </div>
              <button
                type="button"
                onClick={saveSettings}
                disabled={savingSettings || loading}
                className="inline-flex items-center justify-center rounded-full bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savingSettings ? "Saving..." : "Save week settings"}
              </button>
            </div>

            <div className="flex items-center justify-between mt-6 rounded-[1.75rem] border border-amber-200 bg-amber-50 p-4">
              <div>
                <h3 className="text-xl font-semibold text-amber-900">Master Booking Switch</h3>
                <p className="text-sm text-amber-700">{isBookingOpen ? 'Bookings are currently OPEN' : 'Bookings are CLOSED'}</p>
              </div>
              <div className="w-48">
                <ToggleSwitch
                  label="Booking Open"
                  checked={isBookingOpen}
                  onChange={() => setIsBookingOpen(!isBookingOpen)}
                />
              </div>
            </div>

            <div className="mt-6 rounded-[1.75rem] border border-slate-200 bg-slate-50 p-4">
              <div className="space-y-3">
                <label className="block text-sm font-semibold text-slate-700">
                  Upload weekly menu picture
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) => {
                    const selected = event.target.files?.[0] ?? null;
                    if (selected) {
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === "string") {
                          setWeeklyMenuImage(reader.result);
                        }
                      };
                      reader.readAsDataURL(selected);
                    } else {
                      setWeeklyMenuImage(null);
                    }
                  }}
                  className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-700 outline-none file:mr-4 file:rounded-full file:border-0 file:bg-amber-100 file:px-4 file:py-2 file:text-sm file:font-semibold hover:file:bg-amber-200"
                />

                {weeklyMenuImage ? (
                  <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white p-3">
                    <p className="mb-3 text-sm font-semibold text-slate-700">Current weekly menu preview</p>
                    <img
                      src={weeklyMenuImage}
                      alt="Weekly menu preview"
                      className="h-48 w-full rounded-2xl object-contain"
                    />
                  </div>
                ) : null}
              </div>
            </div>

            <div className="mt-6 grid gap-4">
              {loading ? (
                <div className="grid gap-4">
                  {[0, 1, 2, 3, 4].map((index) => (
                    <div
                      key={index}
                      className="h-28 animate-pulse rounded-[1.75rem] border border-slate-200 bg-slate-100"
                    />
                  ))}
                </div>
              ) : null}

              {!loading
                ? settings.map((day) => (
                    <article
                      key={day.dayName}
                      className="rounded-[1.75rem] border border-slate-200 bg-slate-50 p-4"
                    >
                      <h3 className="text-xl font-semibold text-slate-950 mb-3">
                        {day.dayName}
                      </h3>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <ToggleSwitch
                          label="Mark as Holiday"
                          checked={day.isHoliday}
                          onChange={() => toggleSetting(day.dayName, "isHoliday")}
                        />
                        <ToggleSwitch
                          label="Allow Non-Veg"
                          checked={day.isNonVegAvailable}
                          onChange={() => toggleSetting(day.dayName, "isNonVegAvailable")}
                          disabled={day.isHoliday}
                        />
                      </div>
                    </article>
                  ))
                : null}
            </div>
          </section>

          <section className="rounded-[2rem] border border-white/70 bg-white/85 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur">
            <div className="flex items-start justify-between gap-3 mb-6">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.3em] text-amber-700">
                  Orders Overview
                </p>
                <h2 className="display-font mt-2 text-2xl font-semibold text-slate-950">
                  All Orders
                </h2>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleExport()}
                  className="inline-flex items-center justify-center rounded-full bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-200"
                >
                  Export CSV
                </button>
              </div>
            </div>

            {/* Stats Cards */}
            {(() => {
              // Calculate filtered stats
              const uniqueOrders = Array.from(new Map(orders.map((order) => [order.employeeName, order])).values());
              
              const filteredOrdersWithSelections = uniqueOrders
                .map((order) => {
                  let filteredSelections = order.selections;
                  if (filterDay) {
                    filteredSelections = filteredSelections.filter((s) => s.dayName === filterDay);
                  }
                  if (filterMealType) {
                    filteredSelections = filteredSelections.filter((s) => s.mealType === filterMealType);
                  }
                  // Filter out "None" meal types from stats
                  filteredSelections = filteredSelections.filter((sel) => sel.mealType !== "None");
                  return { ...order, filteredSelections };
                })
                .filter((order) => order.filteredSelections.length > 0);

              const totalVeg = filteredOrdersWithSelections.filter((o) =>
                o.filteredSelections.some((s) => s.mealType === "Veg")
              ).length;

              const totalNonVeg = filteredOrdersWithSelections.filter((o) =>
                o.filteredSelections.some((s) => s.mealType === "NonVeg")
              ).length;

              const totalAmountCollected = filteredOrdersWithSelections.reduce((sum, order) => {
                return sum + order.filteredSelections.reduce((selSum, sel) => selSum + sel.amount, 0);
              }, 0);

              return (
                <div className="grid gap-3 sm:grid-cols-4 mb-6">
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 px-4 py-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-400">
                      Total Orders
                    </p>
                    <p className="mt-2 text-2xl font-bold text-slate-950">
                      {filteredOrdersWithSelections.length}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 px-4 py-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-400">
                      Total Veg
                    </p>
                    <p className="mt-2 text-2xl font-bold text-slate-950">
                      {totalVeg}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 px-4 py-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-400">
                      Total Non-Veg
                    </p>
                    <p className="mt-2 text-2xl font-bold text-slate-950">
                      {totalNonVeg}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 px-4 py-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-400">
                      Total Amount
                    </p>
                    <p className="mt-2 text-2xl font-bold text-slate-950">
                      ₹{totalAmountCollected}
                    </p>
                  </div>
                </div>
              );
            })()}

            {/* Filters */}
            <div className="grid gap-3 sm:grid-cols-2 mb-6">
              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
                <label className="block text-xs font-semibold uppercase tracking-[0.25em] text-slate-400 mb-2">
                  Filter by Day
                </label>
                <select
                  value={filterDay}
                  onChange={(e) => setFilterDay(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 outline-none focus:border-amber-500"
                >
                  <option value="">All Days</option>
                  <option value="Monday">Monday</option>
                  <option value="Tuesday">Tuesday</option>
                  <option value="Wednesday">Wednesday</option>
                  <option value="Thursday">Thursday</option>
                  <option value="Friday">Friday</option>
                </select>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
                <label className="block text-xs font-semibold uppercase tracking-[0.25em] text-slate-400 mb-2">
                  Filter by Preference
                </label>
                <select
                  value={filterMealType}
                  onChange={(e) => setFilterMealType(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 outline-none focus:border-amber-500"
                >
                  <option value="">All Preferences</option>
                  <option value="Veg">Veg</option>
                  <option value="NonVeg">Non-Veg</option>
                </select>
              </div>
            </div>

            <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              {orders.length === 0 && !loading ? (
                <div className="p-5 text-center text-sm text-slate-500">
                  No orders available.
                </div>
              ) : (
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50">
                      <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700">
                        Name
                      </th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700">
                        Days and Preference
                      </th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700">
                        UTR # / Amount
                      </th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700">
                        UTR & Screenshot
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from(
                      new Map(orders.map((order) => [order.employeeName, order])).values()
                    )
                      .filter((order) => {
                        if (filterDay && !order.selections.some((s) => s.dayName === filterDay)) {
                          return false;
                        }
                        if (filterMealType && !order.selections.some((s) => s.mealType === filterMealType)) {
                          return false;
                        }
                        return true;
                      })
                      .map((order) => {
                        const sortedSelections = order.selections.sort((a, b) => {
                          const dayOrder = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
                          return dayOrder.indexOf(a.dayName) - dayOrder.indexOf(b.dayName);
                        });

                        // Filter selections based on filterDay and filterMealType
                        let filteredSelections = sortedSelections;
                        
                        if (filterDay) {
                          filteredSelections = filteredSelections.filter((s) => s.dayName === filterDay);
                        }
                        
                        if (filterMealType) {
                          filteredSelections = filteredSelections.filter((s) => s.mealType === filterMealType);
                        }

                        // Remove "None" meal types from display
                        const displaySelections = filteredSelections.filter((sel) => sel.mealType !== "None");

                        // Skip this row if no selections match the filters or all are "None"
                        if (displaySelections.length === 0) {
                          return null;
                        }

                        return (
                          <tr key={order.id} className="border-b border-slate-200 hover:bg-slate-50">
                            <td className="px-6 py-4">
                              <p className="text-sm font-semibold text-slate-950">{order.employeeName}</p>
                              <p className="text-xs text-slate-500">{order.employeeEmail}</p>
                            </td>
                            <td className="px-6 py-4 text-sm text-slate-700">
                              {displaySelections.map((sel) => (
                                <div key={`${order.id}-${sel.dayName}`} className="whitespace-nowrap">
                                  {sel.dayName.slice(0, 3)} - {sel.mealType === "NonVeg" ? "Non-Veg" : sel.mealType === "Veg" ? "Veg" : "None"}
                                </div>
                              ))}
                            </td>
                            <td className="px-6 py-4 text-sm text-slate-950">
                              <p className="font-semibold">{order.utrNumber ?? "—"}</p>
                              <p className="text-slate-600">{formatMoney(order.totalAmount)}</p>
                            </td>
                            <td className="px-6 py-4 text-sm text-slate-700">
                              <div className="flex items-center gap-2">
                                <span className={`inline-block w-3 h-3 rounded-full ${order.utrNumber ? "bg-emerald-500" : "bg-slate-300"}`} />
                                <span>{order.utrNumber ? "✓" : "✗"}</span>
                              </div>
                              <div className="flex items-center gap-2 mt-1">
                                <span className={`inline-block w-3 h-3 rounded-full ${order.paymentScreenshot ? "bg-emerald-500" : "bg-slate-300"}`} />
                                <span>{order.paymentScreenshot ? "✓" : "✗"}</span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </section>
      </div>
    </main>
  );
}

function ToggleSwitch({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
}) {
  return (
    <label
      className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-semibold whitespace-nowrap ${disabled ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400" : "cursor-pointer border-slate-200 bg-white text-slate-800"}`}
    >
      <span className="flex-shrink-0">{label}</span>
      <span className="relative inline-flex h-7 w-12 flex-shrink-0 items-center rounded-full bg-slate-200 transition">
        <input
          type="checkbox"
          checked={checked}
          onChange={onChange}
          disabled={disabled}
          className="peer sr-only"
        />
        <span
          className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition ${checked ? "translate-x-5 bg-emerald-600" : "translate-x-0"}`}
        />
      </span>
    </label>
  );
}

function StatusPill({ status }: { status: OrderRecord["paymentStatus"] }) {
  const colorClasses =
    status === "Verified"
      ? "bg-emerald-100 text-emerald-700"
      : status === "AwaitingVerification"
        ? "bg-amber-100 text-amber-700"
        : "bg-slate-100 text-slate-600";

  return (
    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${colorClasses}`}>
      {PAYMENT_STATUS_LABELS[status]}
    </span>
  );
}
