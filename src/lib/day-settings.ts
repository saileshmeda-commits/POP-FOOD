import { prisma } from "@/lib/prisma";
import { DAY_ORDER, getDefaultDaySettings } from "@/lib/menu";

export async function ensureDefaultDaySettings() {
  const existing = await prisma.daySettings.findMany({
    orderBy: {
      id: "asc",
    },
  });

  if (existing.length > 0) {
    return existing;
  }

  await prisma.daySettings.createMany({
    data: getDefaultDaySettings(),
  });

  return prisma.daySettings.findMany({
    orderBy: {
      id: "asc",
    },
  });
}

export async function saveDaySettings(
  settings: Array<{
    dayName: string;
    isHoliday?: boolean;
    isNonVegAvailable?: boolean;
  }>,
) {
  const updates = settings
    .filter((item) => DAY_ORDER.includes(item.dayName as (typeof DAY_ORDER)[number]))
    .map((item) =>
      prisma.daySettings.upsert({
        where: {
          dayName: item.dayName,
        },
        update: {
          isHoliday: Boolean(item.isHoliday),
          isNonVegAvailable: Boolean(item.isNonVegAvailable),
        },
        create: {
          dayName: item.dayName,
          isHoliday: Boolean(item.isHoliday),
          isNonVegAvailable: Boolean(item.isNonVegAvailable),
        },
      }),
    );

  if (updates.length > 0) {
    await prisma.$transaction(updates);
  }

  return prisma.daySettings.findMany({
    orderBy: {
      id: "asc",
    },
  });
}
export async function ensureAppConfig() {
  let config = await prisma.appConfig.findFirst({ orderBy: { id: 'asc' } });
  if (!config) {
    config = await prisma.appConfig.create({ data: { isBookingOpen: true, weeklyMenuImage: null } });
  }
  return config;
}

export async function updateBookingOpen(isOpen: boolean) {
  let config = await prisma.appConfig.findFirst({ orderBy: { id: 'asc' } });
  if (!config) {
    config = await prisma.appConfig.create({ data: { isBookingOpen: isOpen, weeklyMenuImage: null } });
  } else {
    config = await prisma.appConfig.update({ where: { id: config.id }, data: { isBookingOpen: isOpen } });
  }
  return config;
}
