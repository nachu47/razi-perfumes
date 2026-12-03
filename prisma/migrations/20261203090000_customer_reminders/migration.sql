-- AlterTable
ALTER TABLE "StoreSetting" ADD COLUMN     "reminderCartTemplate" TEXT NOT NULL DEFAULT 'Hi {name}! Your cart is calling: {products} is still in your cart{urgency} Complete your order before it runs out: {link}',
ADD COLUMN     "reminderWishlistTemplate" TEXT NOT NULL DEFAULT 'Hi {name}! We noticed you saved {products} to your wishlist. It''s still waiting for you{urgency} Take another look: {link}';

-- CreateTable
CREATE TABLE "Reminder" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "sentById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Reminder_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Reminder_userId_kind_createdAt_idx" ON "Reminder"("userId", "kind", "createdAt");

-- AddForeignKey
ALTER TABLE "Reminder" ADD CONSTRAINT "Reminder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

