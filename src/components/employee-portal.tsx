"use client";

import { FormEvent, useEffect, useState } from "react";
import QRCode from "react-qr-code";
import {
  buildUpiIntent,
  formatMoney,
  getMealLabel,
  type DaySetting,
  type MealType,
  type OrderRecord,
} from "@/lib/menu";

type EmployeeSelections = Record<string, MealType>;

function buildInitialSelections(settings: DaySetting[]) {
  return settings.reduce<EmployeeSelections>((accumulator, day) => {
    if (!day.isHoliday) {
      accumulator[day.dayName] = "None";
    }

    return accumulator;
  }, {});
}

export function EmployeePortal() {
  const [settings, setSettings] = useState<DaySetting[]>([]);
  const [isBookingOpen, setIsBookingOpen] = useState(true);
  const [selections, setSelections] = useState<EmployeeSelections>({});
  const [employeeName, setEmployeeName] = useState("");
  const [employeeEmail, setEmployeeEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [utrNumber, setUtrNumber] = useState("");
  const [paymentScreenshot, setPaymentScreenshot] = useState<File | null>(null);
  const [paymentScreenshotPreview, setPaymentScreenshotPreview] = useState<string | null>(null);
  const [weeklyMenuImage, setWeeklyMenuImage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadSettings() {
      try {
        setLoading(true);
        const response = await fetch("/api/settings", {
          cache: "no-store",
        });
        const data = (await response.json()) as { settings?: DaySetting[]; config?: import('@/lib/menu').AppConfigRecord; error?: string };

        if (!response.ok) {
          throw new Error(data.error ?? "Unable to load the weekly menu.");
        }

        if (!active) {
          return;
        }

        const nextSettings = data.settings ?? [];
        if (data.config) {
          setIsBookingOpen(data.config.isBookingOpen);
          setWeeklyMenuImage(data.config.weeklyMenuImage ?? null);
        }
        setSettings(nextSettings);
        setSelections(buildInitialSelections(nextSettings));
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load the weekly menu.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadSettings();

    return () => {
      active = false;
    };
  }, []);

  const activeDays = settings.filter((day) => !day.isHoliday);

  function readFileAsDataUrl(file: File) {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          resolve(reader.result);
        } else {
          reject(new Error("Unable to read screenshot file."));
        }
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }

  const totalAmount = activeDays.reduce((sum, day) => {
    const mealType = selections[day.dayName] ?? "None";

    if (mealType === "Veg") {
      return sum + 50;
    }

    if (mealType === "NonVeg" && day.isNonVegAvailable) {
      return sum + 70;
    }

    return sum;
  }, 0);

  async function handleCreateOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    setSuccessMessage(null);

    if (!employeeName.trim() || !employeeEmail.trim()) {
      window.alert("Please enter your name and email.");
      return;
    }
    
    if (!employeeEmail.includes("@popclub.co")) {
      window.alert("Email must contain @popclub.co");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          employeeName,
          employeeEmail,
          selections: activeDays.map((day) => ({
            dayName: day.dayName,
            mealType: selections[day.dayName] ?? "None",
          })),
        }),
      });

      const data = (await response.json()) as { order?: OrderRecord; error?: string };

      if (!response.ok || !data.order) {
        throw new Error(data.error ?? "Unable to create the order.");
      }

      setOrder(data.order);
      setUtrNumber("");
      setSuccessMessage(null);
    } catch (createError) {
      setSubmitError(
        createError instanceof Error
          ? createError.message
          : "Unable to create the order.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSubmitVerification() {
    setSubmitError(null);
    setSuccessMessage(null);

    if (!order) {
      setSubmitError("Generate the payment QR first.");
      return;
    }
    
    if (!utrNumber.trim()) {
      window.alert("Please enter the UTR number.");
      return;
    }

    if (!/^\d{12}$/.test(utrNumber.trim())) {
      window.alert("Enter a valid 12-digit UTR number.");
      return;
    }

    if (!paymentScreenshot) {
      window.alert("Please upload the payment screenshot.");
      return;
    }

    setIsVerifying(true);

    try {
      const screenshotDataUrl = await readFileAsDataUrl(paymentScreenshot);

      const response = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          utrNumber,
          paymentScreenshot: screenshotDataUrl,
          paymentStatus: "AwaitingVerification",
        }),
      });

      const data = (await response.json()) as { order?: OrderRecord; error?: string };

      if (!response.ok || !data.order) {
        throw new Error(data.error ?? "Unable to submit the UTR number.");
      }

      setOrder(data.order);
      setSuccessMessage("Your UTR and screenshot have been submitted for HR verification.");
      setUtrNumber("");
      setPaymentScreenshot(null);
      setPaymentScreenshotPreview(null);
    } catch (verifyError) {
      setSubmitError(
        verifyError instanceof Error
          ? verifyError.message
          : "Unable to submit the UTR number.",
      );
    } finally {
      setIsVerifying(false);
    }
  }

  return (
    <main className="px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <header className="rounded-[2rem] border border-white/70 bg-white/75 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl space-y-3">
              <p className="text-sm font-semibold uppercase tracking-[0.3em] text-amber-700">
                Employee Portal
              </p>
              <h1 className="display-font text-4xl font-semibold text-slate-950 sm:text-5xl">
                Select your weekly meals and pay with one QR.
              </h1>
              <p className="max-w-2xl text-base leading-7 text-slate-600">
                Choose the meal for each active weekday, generate a payment QR,
                then submit your UTR for HR verification.
              </p>
            </div>
          </div>
        </header>

        {weeklyMenuImage ? (
          <section className="rounded-[2rem] border border-slate-200 bg-slate-50 p-4 shadow-sm">
            <p className="text-sm font-semibold uppercase tracking-[0.3em] text-slate-500">
              Weekly menu image
            </p>
            <div className="mt-4 overflow-hidden rounded-[1.75rem] bg-white shadow-sm">
              <img
                src={weeklyMenuImage}
                alt="Weekly menu"
                className="h-auto w-full object-contain"
              />
            </div>
          </section>
        ) : null}

        {error ? (
          <section className="rounded-3xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-700">
            {error}
          </section>
        ) : null}

        {!isBookingOpen ? (
          <section className="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-center shadow-sm">
            <h2 className="text-2xl font-bold text-rose-900">Bookings are Closed</h2>
            <p className="mt-2 text-rose-700">The HR administrator has disabled meal bookings for now. Please check back later.</p>
          </section>
        ) : (
        <section className="grid gap-6 lg:grid-cols-[1.5fr_0.9fr]">
          <form
            onSubmit={handleCreateOrder}
            className="space-y-6 rounded-[2rem] border border-white/70 bg-white/80 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur"
          >
            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-2">
                <span className="text-sm font-semibold text-slate-700">
                  Employee Name
                </span>
                <input
                  value={employeeName}
                  onChange={(event) => setEmployeeName(event.target.value)}
                  placeholder="Enter full name"
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
                />
              </label>
              <label className="space-y-2">
                <span className="text-sm font-semibold text-slate-700">
                  Employee Email
                </span>
                <input
                  type="email"
                  value={employeeEmail}
                  onChange={(event) => setEmployeeEmail(event.target.value)}
                  placeholder="name@company.com"
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
                />
              </label>
            </div>

            <div className="space-y-4">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <h2 className="display-font text-2xl font-semibold text-slate-950">
                    Weekly menu
                  </h2>
                  <p className="text-sm text-slate-500">
                    Hidden days are already marked as holidays by HR.
                  </p>
                </div>
                <span className="rounded-full bg-amber-100 px-4 py-2 text-sm font-semibold text-amber-800">
                  {activeDays.length} active days
                </span>
              </div>

              {loading ? (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {[0, 1, 2, 3, 4].map((index) => (
                    <div
                      key={index}
                      className="h-52 animate-pulse rounded-[1.75rem] border border-slate-200 bg-slate-100"
                    />
                  ))}
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {activeDays.map((day) => (
                    <fieldset
                      key={day.dayName}
                      className="rounded-[1.75rem] border border-slate-200 bg-slate-50 p-4"
                    >
                      <legend className="px-2 text-lg font-semibold text-slate-950">
                        {day.dayName}
                      </legend>
                      <p className="px-2 pb-3 text-sm text-slate-500">
                        Choose one option for {day.dayName.toLowerCase()}.
                      </p>

                      <div className="space-y-3">
                        <MealOption
                          groupName={day.dayName}
                          label="Veg"
                          amount="₹50"
                          checked={(selections[day.dayName] ?? "None") === "Veg"}
                          onChange={() =>
                            setSelections((current) => ({
                              ...current,
                              [day.dayName]: "Veg",
                            }))
                          }
                        />

                        {day.isNonVegAvailable ? (
                          <MealOption
                            groupName={day.dayName}
                            label="Non-Veg"
                            amount="₹70"
                            checked={(selections[day.dayName] ?? "None") === "NonVeg"}
                            onChange={() =>
                              setSelections((current) => ({
                                ...current,
                                [day.dayName]: "NonVeg",
                              }))
                            }
                          />
                        ) : null}

                        <MealOption
                          groupName={day.dayName}
                          label="None"
                          amount="₹0"
                          checked={(selections[day.dayName] ?? "None") === "None"}
                          onChange={() =>
                            setSelections((current) => ({
                              ...current,
                              [day.dayName]: "None",
                            }))
                          }
                        />
                      </div>

                      <p className="mt-4 rounded-2xl bg-white px-3 py-2 text-sm text-slate-500">
                        Current choice: {getMealLabel(selections[day.dayName] ?? "None")}
                      </p>
                    </fieldset>
                  ))}
                </div>
              )}
            </div>

            {submitError ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                {submitError}
              </div>
            ) : null}

            <div className="flex flex-col gap-4 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium uppercase tracking-[0.25em] text-slate-500">
                  Total Amount
                </p>
                <p className="display-font text-4xl font-semibold text-slate-950">
                  {formatMoney(totalAmount)}
                </p>
              </div>
              <button
                type="submit"
                disabled={isSubmitting || loading}
                className="inline-flex items-center justify-center rounded-full bg-slate-950 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? "Generating QR..." : "Generate Payment QR"}
              </button>
            </div>
          </form>

          <aside className="space-y-6">
            <div className="rounded-[2rem] border border-white/70 bg-slate-950 p-6 text-white shadow-[0_24px_80px_rgba(15,23,42,0.16)]">
              <p className="text-sm font-semibold uppercase tracking-[0.3em] text-amber-300">
                Live Summary
              </p>
              <div className="mt-4 space-y-3">
                <div className="rounded-3xl bg-white/10 p-4">
                  <p className="text-sm text-slate-300">Employee</p>
                  <p className="text-lg font-semibold">
                    {employeeName.trim() || "Waiting for details"}
                  </p>
                </div>
                <div className="rounded-3xl bg-white/10 p-4">
                  <p className="text-sm text-slate-300">Payment total</p>
                  <p className="display-font text-3xl font-semibold">
                    {formatMoney(totalAmount)}
                  </p>
                </div>
                <div className="rounded-3xl bg-white/10 p-4 text-sm leading-6 text-slate-200">
                  Select meals only for the active days. Non-Veg appears only when HR
                  enables it for that day.
                </div>
              </div>
            </div>

            {order ? (
              <section className="rounded-[2rem] border border-white/70 bg-white/90 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur">
                <p className="text-sm font-semibold uppercase tracking-[0.3em] text-emerald-700">
                  Payment Screen
                </p>
                <h2 className="display-font mt-2 text-2xl font-semibold text-slate-950">
                  Scan and pay exactly {formatMoney(order.totalAmount)}
                </h2>
                <div className="mt-5 rounded-[1.5rem] bg-white p-4 shadow-inner ring-1 ring-slate-200">
                  <div className="flex items-center justify-center overflow-hidden rounded-2xl bg-white p-3">
                    <QRCode value={buildUpiIntent(order.totalAmount)} size={220} />
                  </div>
                </div>

                <p className="mt-4 text-sm leading-6 text-slate-600">
                  Use the QR above to pay the exact amount. Once complete, enter the
                  12-digit UTR below and upload your payment screenshot.
                </p>

                {order.paymentScreenshot ? (
                  <div className="mt-4 overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-sm font-semibold text-slate-700">Uploaded screenshot</p>
                    <img
                      src={order.paymentScreenshot}
                      alt="Uploaded payment screenshot"
                      className="mt-3 h-48 w-full rounded-2xl object-contain"
                    />
                  </div>
                ) : null}

                <div className="mt-5 space-y-3">
                  <label className="space-y-2">
                    <span className="text-sm font-semibold text-slate-700">
                      Enter 12-digit UTR Number
                    </span>
                    <input
                      inputMode="numeric"
                      pattern="[0-9]{12}"
                      value={utrNumber}
                      onChange={(event) => setUtrNumber(event.target.value)}
                      placeholder="123456789012"
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                    />
                  </label>

                  <label className="space-y-2">
                    <span className="text-sm font-semibold text-slate-700">
                      Upload payment screenshot
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(event) => {
                        const selected = event.target.files?.[0] ?? null;
                        setPaymentScreenshot(selected);
                        setPaymentScreenshotPreview(selected ? URL.createObjectURL(selected) : null);
                      }}
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition file:mr-4 file:rounded-full file:border-0 file:bg-amber-100 file:px-4 file:py-2 file:text-sm file:font-semibold hover:file:bg-amber-200"
                    />
                  </label>

                  {paymentScreenshotPreview ? (
                    <div className="overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-sm font-semibold text-slate-700">Screenshot preview</p>
                      <img
                        src={paymentScreenshotPreview}
                        alt="Payment screenshot preview"
                        className="mt-3 h-52 w-full rounded-2xl object-contain"
                      />
                    </div>
                  ) : null}

                  <button
                    type="button"
                    onClick={handleSubmitVerification}
                    disabled={isVerifying}
                    className="inline-flex w-full items-center justify-center rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isVerifying ? "Submitting..." : "Submit Verification"}
                  </button>
                </div>

                {successMessage ? (
                  <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
                    {successMessage}
                  </div>
                ) : null}
              </section>
            ) : (
              <section className="rounded-[2rem] border border-dashed border-slate-300 bg-white/70 p-6 text-slate-600 shadow-[0_24px_80px_rgba(15,23,42,0.05)]">
                <p className="text-sm font-semibold uppercase tracking-[0.3em] text-slate-400">
                  Next Step
                </p>
                <p className="mt-3 text-base leading-7">
                  Complete the meal selection and generate your payment QR to unlock
                  the payment and UTR submission screen.
                </p>
              </section>
            )}
          </aside>
        </section>
      )}
      </div>
    </main>
  );
}

function MealOption({
  groupName,
  label,
  amount,
  checked,
  onChange,
}: {
  groupName: string;
  label: string;
  amount: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 transition hover:border-amber-300 hover:bg-amber-50">
      <span>
        <span className="block font-semibold text-slate-900">{label}</span>
        <span className="text-sm text-slate-500">{amount}</span>
      </span>
      <span className="relative flex h-5 w-5 items-center justify-center">
        <input
          type="radio"
          name={groupName}
          checked={checked}
          onChange={onChange}
          className="peer sr-only"
        />
        <span className="absolute inset-0 rounded-full border border-slate-300 bg-white peer-checked:border-amber-500 peer-checked:bg-amber-500" />
        <span className="absolute h-2.5 w-2.5 rounded-full bg-white opacity-0 transition peer-checked:opacity-100" />
      </span>
    </label>
  );
}

