"use client";

import React, { useState, useEffect } from "react";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MenuItem } from "@/actions/getMenu";
import { DEFAULT_MENU_ITEMS, MENU_TYPE_ORDER } from "@/lib/menu-items";
import { toast } from "sonner";
import { useUser } from "@clerk/nextjs";

interface MenuDataPoint {
  time: string;
  heineken: number;
  corona: number;
  peroni: number;
  aperol_spritz: number;
  vin_rosu: number;
  vin_alb: number;
  prosecco: number;
  vin_spumant_fara_alcool: number;
  apa: number;
  cola: number;
  jameson: number;
  jameson_black_barrel: number;
  fireball: number;
  tequilla: number;
}

const initialMenu = DEFAULT_MENU_ITEMS;

export function AdminTable({ initial }: { initial?: MenuItem[] }) {
  // Lock one submit at a time
  const [submitting, setSubmitting] = useState(false);

  // Use state to manage menu items
  const [menu, setMenu] = useState(
    initial && initial.length > 0 ? initial : initialMenu,
  );
  // State of page while Toast is active
  const [isToastActive, setIsToastActive] = useState(false);
  const [lastFetchedMinute, setLastFetchedMinute] = useState<number | null>(
    null,
  );

  // Get user information from Clerk
  const { user } = useUser();
  const username = user
    ? `${user.firstName || ""} ${user.lastName || ""}`.trim()
    : "Unknown User";

  const productKeyMap: Record<string, keyof MenuDataPoint> = {
    heineken: "heineken",
    corona: "corona",
    peroni: "peroni",
    prosecco: "prosecco",
    aperol_spritz: "aperol_spritz",
    vin_rosu: "vin_rosu",
    vin_alb: "vin_alb",
    vin_spumant_fara_alcool: "vin_spumant_fara_alcool",
    cola: "cola",
    apa: "apa",
    jameson: "jameson",
    jameson_black_barrel: "jameson_black_barrel",
    fireball: "fireball",
    tequilla: "tequilla",
  };

  // Function to handle quantity increase
  const handleIncrement = (product: string) => {
    setMenu((prevMenu) =>
      prevMenu.map((item) =>
        item.product === product
          ? { ...item, quantity: item.quantity + 1 }
          : item,
      ),
    );
  };

  // Function to handle quantity decrease
  const handleDecrement = (product: string) => {
    setMenu((prevMenu) =>
      prevMenu.map((item) =>
        item.product === product && item.quantity > 0
          ? { ...item, quantity: item.quantity - 1 }
          : item,
      ),
    );
  };

  // Calculate total quantity for the footer
  const totalPrice = menu.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  const newPrice = async () => {
    try {
      const response = await fetch("/api/get-file?key=live_prices.json", {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();

      if (!Array.isArray(data) || data.length === 0) return;

      const lastUpdate = data[data.length - 1];

      setMenu((prev) =>
        prev.map((item) => {
          const normalizedKey = item.product.toLowerCase().replace(/\s+/g, "_");
          const mapKey = productKeyMap[normalizedKey];
          if (!mapKey) return item;
          const candidate = lastUpdate[mapKey];
          return typeof candidate === "number"
            ? { ...item, price: candidate }
            : item;
        }),
      );

      const now = new Date();
      setLastFetchedMinute(now.getMinutes());
    } catch (err) {
      console.error("Fetch error:", err);
    }
  };

  useEffect(() => {
    newPrice();

    const interval = setInterval(() => {
      const now = new Date();
      const currentMinute = now.getMinutes();
      const allowedMinutes = [0, 15, 30, 45];
      const shouldFetch = allowedMinutes.includes(currentMinute);

      if (shouldFetch && currentMinute !== lastFetchedMinute) {
        newPrice();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [lastFetchedMinute]);

  const handleSubmit = async () => {
    if (submitting) return;
    const basket = menu.filter((item) => item.quantity > 0);
    if (!basket.length) return;

    const sold = basket.map((item) => ({
      product: item.product,
      name: item.product,
      qty: item.quantity,
      unitPrice: item.price,
    }));

    setSubmitting(true);
    setMenu((prev) => prev.map((item) => ({ ...item, quantity: 0 })));

    try {
      const response = await fetch("api/update-quantity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ menu, username }),
      });

      if (!response.ok) {
        const { error } = await response.json();
        throw new Error(error || "Failed to submit order");
      }

      setIsToastActive(true);
      toast("oOoOoOOrder quantities updated!", {
        description: `Please add the sum of ${totalPrice} in POS!`,
        id: "submit-toast",
        action: {
          label: "YEEEEEE",
          onClick: async () => {
            setIsToastActive(false);
            const fiscal = await fetch("/api/fiscal/receipt", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ref: `menu-${Date.now()}`,
                clientName: username,
                lines: sold,
              }),
            });
            const data = await fiscal.json().catch(() => ({}));
            if (!fiscal.ok || data.fiscal?.ok === false) {
              toast.error(data.fiscal?.error || "Bon not printed");
            } else {
              toast.success(`Bon ${data.fiscal?.pi?.unp || "printed"}`);
            }
          },
        },
        position: "top-center",
        duration: Infinity,
      });
    } catch (error) {
      console.error("Submit error:", error);
      setIsToastActive(true);
      toast.error("Failed to submit order. Please try again.", {
        position: "top-center",
        duration: 5000,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative">
      {isToastActive && (
        <div
          className="fixed inset-0 bg-black/50 z-40 pointer-events-auto"
          aria-hidden="true"
        />
      )}
      <Table className={isToastActive ? "opacity-50 pointer-events-none" : ""}>
        <TableCaption>
          <Button
            aria-label="submit"
            variant="destructive"
            className="rounded-full p-8 px-30 cursor-pointer"
            onClick={handleSubmit}
            disabled={submitting || isToastActive}
          >
            {submitting ? "Sending…" : "Submit"}
          </Button>
        </TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[100px]">Product</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Price</TableHead>
            <TableHead className="text-center">Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {(() => {
            // Group menu items by type
            const groupedMenu = menu.reduce(
              (acc, item) => {
                if (!acc[item.type]) {
                  acc[item.type] = [];
                }
                acc[item.type].push(item);
                return acc;
              },
              {} as Record<string, typeof menu>,
            );
            // Define the order of types
            const typeOrder = MENU_TYPE_ORDER;

            return typeOrder.map((type) => {
              const items = groupedMenu[type] || [];
              if (items.length === 0) return null;

              return items.map((item) => (
                <TableRow key={item.product}>
                  <TableCell className="font-medium">{item.product}</TableCell>
                  <TableCell>{item.type}</TableCell>
                  <TableCell>{item.price}</TableCell>
                  <TableCell className="text-center">
                    <Button
                      variant="secondary"
                      size="icon"
                      className="size-8"
                      onClick={() => handleDecrement(item.product)}
                    >
                      <Minus />
                    </Button>
                    <span className="mx-4">{item.quantity}</span>
                    <Button
                      variant="secondary"
                      size="icon"
                      className="size-8"
                      onClick={() => handleIncrement(item.product)}
                    >
                      <Plus />
                    </Button>
                  </TableCell>
                </TableRow>
              ));
            });
          })()}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={3}>Total</TableCell>
            <TableCell className="text-center">{totalPrice}</TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  );
}
