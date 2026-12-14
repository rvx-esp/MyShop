import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/** Creates a pending refund if money may have been received for this order. */
export async function openRefund(tx: Prisma.TransactionClient, orderId: string, note: string) {
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
  const unverified = order.paymentStatus === "PENDING" && !!order.transactionId;
  if (order.paymentStatus !== "PAID" && !unverified) return;

  await tx.refund.upsert({
    where: { orderId },
    create: {
      orderId,
      amount: order.totalAmount,
      note: unverified ? `${note}. Payment NOT verified: check TrxID ${order.transactionId} first` : note,
    },
    update: {},
  });
}

/**
 * Cancels an order once, returning its stock and coupon use.
 * Returns false if the order was not in one of the allowed states.
 */
export function cancelOrder(orderId: string, from: ("PENDING" | "PROCESSING" | "SHIPPED")[], note: string) {
  return prisma.$transaction(async (tx) => {
    // The status condition makes a second cancel a no-op, so stock is never added twice.
    const { count } = await tx.order.updateMany({
      where: { id: orderId, status: { in: from } },
      data: { status: "CANCELLED" },
    });
    if (!count) return false;

    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
    for (const item of order.items) {
      if (!item.productId) continue;
      await tx.product.updateMany({
        where: { id: item.productId },
        data: { stock: { increment: item.quantity } },
      });
    }
    if (order.couponId) {
      await tx.coupon.updateMany({
        where: { id: order.couponId, usageCount: { gt: 0 } },
        data: { usageCount: { decrement: 1 } },
      });
    }
    await openRefund(tx, orderId, note);
    return true;
  });
}
