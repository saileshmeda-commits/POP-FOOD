export const DAY_ORDER = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
] as const;

export type DayName = (typeof DAY_ORDER)[number];

export const MEAL_TYPES = ["Veg", "NonVeg", "None"] as const;

export type MealType = (typeof MEAL_TYPES)[number];

export type PaymentStatus = "Pending" | "AwaitingVerification" | "Verified";

export type AppConfigRecord = {
  isBookingOpen: boolean;
  weeklyMenuImage: string | null;
};

export type DaySetting = {
  id: number;
  dayName: DayName;
  isHoliday: boolean;
  isNonVegAvailable: boolean;
};

export type MealSelection = {
  dayName: DayName;
  mealType: MealType;
};

export type OrderSelection = MealSelection & {
  amount: number;
};

export type OrderRecord = {
  id: number;
  employeeName: string;
  employeeEmail: string;
  totalAmount: number;
  paymentStatus: PaymentStatus;
  utrNumber: string | null;
  paymentScreenshot: string | null;
  selections: OrderSelection[];
  createdAt: string;
  updatedAt: string;
};

export const MEAL_PRICES: Record<MealType, number> = {
  Veg: 50,
  NonVeg: 70,
  None: 0,
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  Pending: "Pending",
  AwaitingVerification: "Awaiting Verification",
  Verified: "Verified",
};

export function getDefaultDaySettings() {
  return DAY_ORDER.map((dayName) => ({
    dayName,
    isHoliday: false,
    isNonVegAvailable: false,
  }));
}

export function getMealLabel(mealType: MealType) {
  return mealType === "NonVeg" ? "Non-Veg" : mealType;
}

export function formatMoney(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function buildUpiIntent(amount: number) {
  const upiId = process.env.NEXT_PUBLIC_UPI_ID ?? "YOUR_UPI_ID@bank";
  const payeeName = process.env.NEXT_PUBLIC_HR_NAME ?? "HR_Name";
  const params = new URLSearchParams({
    pa: upiId,
    pn: payeeName,
    am: amount.toFixed(0),
    cu: "INR",
  });

  return `upi://pay?${params.toString()}`;
}