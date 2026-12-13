import { requestReturn } from "@/modules/returns/actions";
import { canReturn } from "@/modules/returns/policy";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import OrderDetailsView, { Order } from "@/modules/account/views/order-details-view";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

export default async function OrderDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) {
    redirect("/sign-in");
  }

  const { id } = await params;

  const order = await prisma.order.findUnique({
    where: {
      orderNumber: id,
      userId: session.user.id, // Security: Ensure it belongs to the user
    },
    include: {
      items: true,
    },
  });

  if (!order) {
    notFound();
  }

  const returnRequest = await prisma.returnRequest.findUnique({ where: { orderId: order.id } });

  return (
    <div className="md:py-4">
      <OrderDetailsView order={order as unknown as Order} />
      <div className="mx-auto max-w-5xl px-4 py-6 space-y-4">
        <a href={`/invoice/${order.orderNumber}`} target="_blank" className="font-semibold text-indigo-600 underline">
          Download invoice
        </a>
        {returnRequest ? (
          <p className="rounded-xl border p-4 text-sm">
            Return request: <strong>{returnRequest.status}</strong>
            {returnRequest.adminNote && <> ({returnRequest.adminNote})</>}
          </p>
        ) : canReturn(order) ? (
          <form action={requestReturn.bind(null, order.id)} className="rounded-xl border p-4 space-y-3">
            <label htmlFor="reason" className="block font-semibold">Request a return</label>
            <textarea id="reason" name="reason" required minLength={10} maxLength={1000} rows={3} className="w-full rounded-lg border p-3 text-sm" placeholder="What is wrong with the product?" />
            <button className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white">Submit</button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
