import { mintTicketId } from "@/lib/mint-ticket";
import prismadb from "@/lib/prismadb";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export async function POST() {
  const ticketId = await mintTicketId();
  if (!ticketId) {
    return NextResponse.json({ error: "No ticket number" }, { status: 503 });
  }
  return NextResponse.json({ ticketId });
}

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token");
  if (!token) return NextResponse.json({ ticket: null });

  const ticketId = (await cookies()).get(`ib_ticket_${token}`)?.value;
  if (!ticketId) return NextResponse.json({ ticket: null });

  const placement = await prismadb.placement.findFirst({
    where: { token, active: true },
    select: { id: true },
  });
  if (!placement) return NextResponse.json({ ticket: null });

  const orders = await prismadb.order.findMany({
    where: { ticketId, placement: { token, active: true } },
    select: { product: true, qty: true, price: true, status: true },
  });

  if (!orders.length) {
    const res = NextResponse.json({ ticket: null, resolved: true });
    res.cookies.delete(`ib_ticket_${token}`);
    return res;
  }

  return NextResponse.json({ ticketId, orders });
}
