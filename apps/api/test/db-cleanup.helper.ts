import type { PrismaService } from '../src/database/prisma.service';

/**
 * Deletes test records in safe foreign-key order so E2E specs are isolated and deterministic.
 */
export async function cleanTestDatabase(prisma: PrismaService): Promise<void> {
  await prisma.notification.deleteMany();
  await prisma.bookingStatusHistory.deleteMany();
  await prisma.bookingItem.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.staffTimeOff.deleteMany();
  await prisma.staffSchedule.deleteMany();
  await prisma.branchClosure.deleteMany();
  await prisma.branchOperatingHour.deleteMany();
  await prisma.staffService.deleteMany();
  await prisma.staff.deleteMany();
  await prisma.branchService.deleteMany();
  await prisma.service.deleteMany();
  await prisma.serviceCategory.deleteMany();
  await prisma.branchImage.deleteMany();
  await prisma.businessMember.deleteMany();
  await prisma.branch.deleteMany();
  await prisma.business.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
}
