import type { BookingStatus as PrismaBookingStatus, Role as PrismaRole } from "@prisma/client";
import type { BookingStatus } from "@/constants/booking";
import type { Role } from "@/constants/roles";

type Equal<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

/** If a constant and its Prisma enum ever differ, these lines stop compiling. */
export const rolesInSync: Equal<Role, PrismaRole> = true;
export const bookingStatusesInSync: Equal<BookingStatus, PrismaBookingStatus> = true;
