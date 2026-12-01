"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Beer, Wine, CupSoda, Martini, X, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Book, Position } from "@/lib/types";
import Counter from "@/components/ui/counter";
import { TicketScreen } from "@/components/ticket/ticket-screen";
import { GuideModal } from "@/components/guide/guide-modal";
import { getPricePlaces, getDiffPlaces } from "@/actions/getPlaces";

type OpenTicket = {
  id: string;
  orders: { product: string; qty: number; price: number; side?: string }[];
};

const ICONS: Record<string, LucideIcon> = {
  Bere: Beer,
  Vin: Wine,
  Racoritoare: CupSoda,
  Spirtoase: Martini,
};

export function PortfolioApp({
  token,
  label,
}: {
  token: string;
  label: string;
}) {
  const [book, setBook] = useState<Book | null>(null);
  const [ticket, setTicket] = useState<OpenTicket | null>(null);
  const [sellQty, setSellQty] = useState<Record<string, number>>({});
  const [sellIntent, setSellIntent] = useState<Position | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const hadTicket = useRef(false);

  const loadBook = useCallback(async () => {
    const res = await fetch(`/api/portfolio?token=${token}`);
    if (!res.ok) return;
    setBook(await res.json());
  }, [token]);

  useEffect(() => {
    void loadBook();

    const id = setInterval(() => {
      const minute = new Date().getMinutes();
      if ([0, 15, 30, 45].includes(minute)) void loadBook();
    }, 1000);

    return () => clearInterval(id);
  }, [loadBook]);

  useEffect(() => {
    let alive = true;

    const load = async () => {
      const res = await fetch(`/api/ticket?token=${token}`);
      const data = await res.json().catch(() => ({}));
      if (!alive) return;
      if (
        data.exchange &&
        data.ticketId &&
        Array.isArray(data.orders) &&
        data.orders.length
      ) {
        hadTicket.current = true;
        setTicket({ id: data.ticketId, orders: data.orders });
      } else {
        setTicket(null);
        if (hadTicket.current || data.resolved) {
          hadTicket.current = false;
          void loadBook();
        }
      }
    };

    void load();
    const id = setInterval(() => void load(), 3000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [token, loadBook]);

  const ret = book?.ret ?? 0;
  const up = ret > 0;
  const down = ret < 0;

  const available = (line: Position) =>
    Math.max(0, line.qty - (line.listed ?? 0));

  const chosen = (line: Position) => {
    const max = available(line);
    if (max < 1) return 0;
    return Math.min(max, Math.max(1, sellQty[line.product] ?? 1));
  };

  const setChosen = (line: Position, next: number) => {
    const max = available(line);
    setSellQty((cur) => ({
      ...cur,
      [line.product]: Math.min(max, Math.max(1, next)),
    }));
  };

  const sell = async (line: Position, side: "sell" | "cashin") => {
    const qty = chosen(line);
    if (qty < 1) return;
    const mark = line.qty ? line.value / line.qty : 0;
    const ask = Math.round(mark * 100) / 100;

    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token,
        product: line.product,
        price: ask,
        qty,
        side,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(data.error || "Could not complete sell", { duration: 4000 });
      return;
    }
    setSellQty((cur) => ({ ...cur, [line.product]: 1 }));
    if (side === "cashin" && data.ticketId) {
      hadTicket.current = true;
      setTicket({
        id: data.ticketId,
        orders: data.orders ?? [
          { product: line.product, qty, price: ask, side: "cashin" },
        ],
      });
    }
    void loadBook();
  };

  const askSellIntent = (line: Position) => {
    if (chosen(line) < 1) return;
    setSellIntent(line);
  };

  const closeSellIntent = () => setSellIntent(null);

  const confirmSellIntent = (side: "sell" | "cashin") => {
    if (!sellIntent) return;
    const line = sellIntent;
    setSellIntent(null);
    void sell(line, side);
  };

  if (ticket) {
    return (
      <TicketScreen
        open
        label={label}
        ticketId={ticket.id}
        orders={ticket.orders}
        caption={
          ticket.orders.some((line) => line.side === "cashin")
            ? "Wait at the table, your drink is coming"
            : "Come to the bar to exchange"
        }
      />
    );
  }

  return (
    <div className="relative min-h-screen bg-background px-4 py-10 text-white">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "url('https://www.transparenttextures.com/patterns/stardust.png')",
        }}
      />
      {sellIntent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-5"
          onClick={closeSellIntent}
        >
          <div
            className="relative w-full max-w-sm rounded-3xl border border-white/20 bg-zinc-950/95 p-5 text-white shadow-[0_12px_40px_rgba(0,0,0,0.45)] backdrop-blur-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeSellIntent}
              aria-label="Close"
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-red-500 text-white active:scale-95"
            >
              <X className="h-4 w-4" strokeWidth={3} />
            </button>
            <p className="pr-10 text-lg font-bold">
              Sell {chosen(sellIntent)}× {sellIntent.product}
            </p>
            <p className="mt-1 text-sm text-white/60">
              Drink it from your portfolio, or sell it to another table.
            </p>
            <div className="mt-5 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => confirmSellIntent("cashin")}
                className="rounded-2xl border border-emerald-200/50 bg-emerald-300/15 px-3 py-3.5 text-base font-bold text-white shadow-[inset_0_1px_0_rgba(182,245,200,0.5),0_10px_30px_rgba(46,139,87,0.2)] backdrop-blur-xl active:scale-95"
              >
                Drink
              </button>
              <button
                type="button"
                onClick={() => confirmSellIntent("sell")}
                className="rounded-2xl border border-amber-200/50 bg-amber-300/15 px-3 py-3.5 text-base font-bold text-white shadow-[inset_0_1px_0_rgba(255,236,200,0.5),0_10px_30px_rgba(217,119,6,0.2)] backdrop-blur-xl active:scale-95"
              >
                Sell to another table
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="relative z-10 mx-auto flex w-full max-w-md flex-col items-center">
        <Link
          href={`/t/${token}`}
          className="absolute left-0 top-0 inline-flex rounded-full border border-white/20 bg-white/15 px-4 py-1.5 text-sm font-semibold text-white backdrop-blur-xl"
        >
          ← Menu
        </Link>
        <img
          src="/InvestoBar.svg"
          alt="InvestoBar"
          className="mb-6 h-16 w-auto"
        />
        <h1 className="text-3xl font-extrabold">{label}</h1>
        <p className="mt-1 text-sm text-white/50">Portfolio</p>
        <button
          type="button"
          onClick={() => setGuideOpen(true)}
          className="mt-3 w-fit rounded-full border border-white/20 bg-white/15 px-4 py-1.5 text-sm font-semibold text-white backdrop-blur-xl"
        >
          Portfolio Guide
        </button>
        <GuideModal
          open={guideOpen}
          title="Portfolio Guide"
          onClose={() => setGuideOpen(false)}
        >
          <ul className="list-disc space-y-3 pl-5">
            <li>
              Sell lets you drink a holding, or list it for another table.
            </li>
            <li>
              Drink: the bar brings it to your table. You already paid when you
              bought it into the portfolio, so you do not pay again. The holding
              leaves your book.
            </li>
            <li>
              Sell to another table: it appears as a yellow card. Meet the buyer
              at the bar.
            </li>
            <li>
              Cost is what you paid for drinks still open, plus what you paid
              for drinks already closed.
            </li>
            <li>
              Holdings is the current market value of drinks you still have.
            </li>
            <li>
              Cash is what you already received from drinks you sold or drank.
            </li>
            <li>
              The percentage is (holdings + cash − cost) / cost. Green is up,
              red is down.
            </li>
          </ul>
        </GuideModal>

        <p
          className={cn(
            "mt-4 text-2xl font-bold tabular-nums",
            up && "text-[#b6f5c8]",
            down && "text-red-200",
            !up && !down && "text-white/60",
          )}
        >
          {up ? "+" : ""}
          <Counter
            value={Math.abs(ret * 100)}
            fontSize={28}
            places={getDiffPlaces(ret * 100)}
            gap={1}
            horizontalPadding={0}
            borderRadius={0}
            padding={0}
            gradientHeight={0}
            gradientFrom="transparent"
            gradientTo="transparent"
            fontWeight={700}
            textColor="inherit"
          />
          %
        </p>
        <p className="text-sm text-white/50">
          Cost {book?.cost.toFixed(2) ?? "0.00"} · Holdings{" "}
          {book?.holdings.toFixed(2) ?? "0.00"} · Cash{" "}
          {book?.cash.toFixed(2) ?? "0.00"}
        </p>

        <div className="mt-8 w-full space-y-3">
          {book?.positions.map((line) => {
            const gain = line.pnl > 0;
            const loss = line.pnl < 0;
            const shell = gain
              ? "border-emerald-400/30 bg-gradient-to-br from-[#2E8B57]/70 to-[#3CB371]/50"
              : loss
                ? "border-red-400/30 bg-gradient-to-br from-[#DC143C]/70 to-[#FF4500]/50"
                : "border-white/10 bg-white/5";
            const Icon = ICONS.Bere;

            return (
              <article
                key={line.product}
                className={cn(
                  "flex items-center gap-3 rounded-3xl border p-3 backdrop-blur-xl",
                  shell,
                )}
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10">
                  <Icon className="h-5 w-5 text-white/90" strokeWidth={1.5} />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-sm font-semibold">
                    {line.product}
                    <span className="ml-2 text-white/60">{line.qty}×</span>
                  </h2>
                  <p className="flex items-baseline gap-1 text-lg font-bold tabular-nums">
                    <Counter
                      value={line.value}
                      fontSize={18}
                      places={getPricePlaces(line.value)}
                      gap={1}
                      horizontalPadding={0}
                      borderRadius={0}
                      padding={0}
                      gradientHeight={0}
                      gradientFrom="transparent"
                      gradientTo="transparent"
                      fontWeight={700}
                      textColor="inherit"
                    />
                    <span className="text-xs font-medium">RON</span>
                  </p>{" "}
                  <p className="mt-0.5 flex items-center gap-0.5 text-xs font-medium text-yellow-200">
                    <span>{gain ? "+" : loss ? "−" : ""}</span>
                    <Counter
                      value={Math.abs(line.ret * 100)}
                      fontSize={12}
                      places={getDiffPlaces(line.ret * 100)}
                      gap={1}
                      horizontalPadding={0}
                      borderRadius={0}
                      padding={0}
                      gradientHeight={0}
                      gradientFrom="transparent"
                      gradientTo="transparent"
                      fontWeight={600}
                      textColor="inherit"
                    />
                    <span>%</span>
                  </p>{" "}
                </div>
                {available(line) > 0 ? (
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    {available(line) > 1 && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setChosen(line, chosen(line) - 1)}
                          disabled={chosen(line) <= 1}
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 text-sm font-bold disabled:opacity-30"
                        >
                          −
                        </button>
                        <span className="w-6 text-center text-sm font-bold tabular-nums">
                          {chosen(line)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setChosen(line, chosen(line) + 1)}
                          disabled={chosen(line) >= available(line)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 text-sm font-bold disabled:opacity-30"
                        >
                          +
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => askSellIntent(line)}
                      className="shrink-0 rounded-2xl bg-white/15 px-4 py-2.5 text-sm font-bold text-white active:scale-95"
                    >
                      Sell{chosen(line) > 1 ? ` ${chosen(line)}` : ""}
                    </button>
                  </div>
                ) : (
                  <span className="shrink-0 rounded-2xl bg-white/15 px-4 py-2.5 text-sm font-bold text-amber-50">
                    Listed
                  </span>
                )}
              </article>
            );
          })}
          {book && book.positions.length === 0 && book.cost === 0 && (
            <p className="py-10 text-center text-sm text-white/40">
              No confirmed drinks yet
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
