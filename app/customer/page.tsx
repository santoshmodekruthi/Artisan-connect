"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BadgeCheck, MapPin, Navigation, Search, Siren, Star } from "lucide-react";
import { coopGet, coopPost, type CoopBooking, type CoopPayment, type CoopWorker } from "@/lib/coopApi";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import WorkerMap from "@/components/coop/WorkerMap";
import { useAuth } from "@/context/AuthContext";
import { useT } from "@/context/LanguageContext";

export default function CustomerPage() {
  const { signOut } = useAuth();
  const { tx: t } = useT();
  const [data, setData] = useState<any>(null);
  const [workers, setWorkers] = useState<CoopWorker[]>([]);
  const [service, setService] = useState("");
  const [area, setArea] = useState("");
  const [selected, setSelected] = useState<CoopWorker | null>(null);
  const [emergency, setEmergency] = useState(false);
  const [hours, setHours] = useState("2");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [center, setCenter] = useState<[number, number] | null>(null);
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [reviewText, setReviewText] = useState("");
  const [reviewRating, setReviewRating] = useState("5");

  const load = async () => {
    try {
      const next = await coopGet();
      setData(next);
      setWorkers(next.workers || []);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load workers");
    }
  };

  useEffect(() => { load(); }, []);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setService(params.get("service") || "");
    setArea(params.get("area") || "");
  }, []);

  const visible = useMemo(() => workers.filter((worker) =>
    (!service || worker.skill.toLowerCase().includes(service.toLowerCase())) &&
    (!area || worker.area.toLowerCase().includes(area.toLowerCase()))
  ).sort((a, b) => center
    ? distanceKm(center, a) - distanceKm(center, b)
    : b.rating - a.rating), [workers, service, area, center]);

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setMessage("Location is unavailable in this browser. Enter an area manually.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setCenter([coords.latitude, coords.longitude]);
        setMessage("Showing approximate distance from your location.");
      },
      () => setMessage("Location permission was not granted. Enter an area manually."),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  };

  const book = async () => {
    if (!selected) return;
    try {
      await coopPost("book", { workerId: selected.id, emergency, hours, date, note, area: area || selected.area });
      setMessage(emergency ? "Emergency request submitted" : "Booking submitted");
      setSelected(null);
      setEmergency(false);
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Booking failed");
    }
  };

  const action = async (bookingId: string, type: "cancel" | "pay") => {
    try {
      if (type === "pay") {
        await coopPost(type, { bookingId, method: paymentMethod });
      } else {
        await coopPost(type, { bookingId });
      }
      setMessage(type === "pay" ? "Demo payment completed and invoice generated" : "Booking cancelled");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Action failed");
    }
  };

  const review = async (bookingId: string) => {
    try {
      await coopPost("review", { bookingId, rating: Number(reviewRating), text: reviewText });
      setMessage("Thank you — your review has been saved");
      setReviewText("");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save your review");
    }
  };

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-5 pb-16 pt-5 md:px-8">
      <header className="flex items-center justify-between rounded-[28px] border border-[#f1e2d0] bg-white px-4 py-3 shadow-sm">
        <Link href="/" className="font-bold text-[#C2410C]">Artisan Connect</Link>
        <div className="flex items-center gap-2"><LanguageSwitcher /><button onClick={() => { void signOut().then(() => window.location.assign("/")); }} className="rounded-full border px-3 py-2 text-sm font-bold">Sign out</button></div>
      </header>

      <section className="mt-6 grid gap-4 rounded-[28px] bg-[#27346A] p-6 text-white md:grid-cols-[1fr_1fr_auto]">
        <label className="flex items-center gap-2 rounded-2xl bg-white px-4 text-[#2A1A10]"><Search className="h-5 w-5" /><input value={service} onChange={(e) => setService(e.target.value)} list="coop-services" placeholder={t("All services")} className="w-full py-3 outline-none" /><datalist id="coop-services">{(data?.services || []).map((item: string) => <option key={item} value={item} />)}</datalist></label>
        <label className="flex items-center gap-2 rounded-2xl bg-white px-4 text-[#2A1A10]"><MapPin className="h-5 w-5" /><input value={area} onChange={(e) => setArea(e.target.value)} placeholder={t("Area")} className="w-full py-3 outline-none" /><button type="button" onClick={useMyLocation} aria-label={t("Use my location")}><Navigation className="h-5 w-5" /></button></label>
        <button onClick={() => setEmergency(true)} className="flex items-center justify-center gap-2 rounded-2xl bg-[#F5A524] px-5 py-3 font-bold text-[#2A1A10]"><Siren className="h-5 w-5" />{t("Emergency")}</button>
      </section>

      {emergency ? (
        <section className="mt-5 rounded-[28px] border border-[#F5A524] bg-[#FFF8E8] p-5">
          <h2 className="text-lg font-bold">{t("Emergency request")}</h2>
          <p className="mt-1 text-sm text-[#6B5446]">{t("Choose an available worker below. Emergency requests receive a {rate}% demo surcharge.", { rate: data?.cfg?.emergencySurcharge ?? 50 })}</p>
        </section>
      ) : null}

      <section className="mt-8">
        <h1 className="font-display text-3xl font-bold">{t("Nearby verified workers")}</h1>
        {message ? <p className="mt-3 rounded-2xl bg-[#FFF8E8] px-4 py-3 text-sm font-semibold">{message}</p> : null}
        <div className="mt-5 overflow-hidden rounded-[28px] border border-[#f1e2d0] bg-white p-3">
          <WorkerMap workers={visible} center={center} />
          <p className="px-2 pt-2 text-xs text-[#6B5446]">{t("Worker pins show approximate service-area locations. OpenStreetMap map tiles require an internet connection.")}</p>
        </div>
        <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {visible.map((worker) => (
            <article key={worker.id} className="rounded-[28px] border border-[#f1e2d0] bg-white p-5">
              <div className="flex items-start justify-between"><div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#E8DCC8] text-lg font-bold text-[#9A3F1F]">{worker.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}</div><span className="flex items-center gap-1 rounded-full bg-[#EAF7F0] px-2 py-1 text-xs font-bold text-[#2F6B4F]"><BadgeCheck className="h-4 w-4" />{t("Verified")}</span></div>
              <h2 className="mt-4 text-xl font-bold">{worker.name}</h2>
              <p className="mt-1 text-sm font-semibold text-[#C2410C]">{t(worker.skill)} · {worker.experience} {t("years")}</p>
              <p className="mt-3 text-sm text-[#6B5446]">{t(worker.coop)}</p>
              <p className="mt-2 flex items-center gap-1 text-sm text-[#6B5446]"><MapPin className="h-4 w-4" />{worker.area}{center ? ` · ${distanceKm(center, worker).toFixed(1)} ${t("km")}` : ""} · {t("Available")}</p>
              <div className="mt-5 flex items-center justify-between border-t pt-4"><p><span className="text-lg font-bold">₹{worker.rate}</span>/hr</p><p className="flex items-center gap-1 text-sm font-bold"><Star className="h-4 w-4 fill-[#F5A524] text-[#F5A524]" />{worker.rating || "New"}</p></div>
              <button disabled={!worker.available} onClick={() => setSelected(worker)} className="mt-4 w-full rounded-2xl bg-[#C2410C] py-3 font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">{t("Book worker")}</button>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-bold">{t("My bookings")}</h2>
        <div className="mt-4 space-y-3">
          {(data?.bookings || []).length === 0 ? <p className="rounded-2xl bg-white p-4 text-sm text-[#6B5446]">{t("No bookings yet. Find a worker to get started.")}</p> : null}
          {(data?.bookings || []).map((booking: CoopBooking) => (
            <article key={booking.id} className="flex flex-col gap-3 rounded-2xl border border-[#f1e2d0] bg-white p-4 md:flex-row md:items-center md:justify-between">
              <div><div className="flex items-center gap-2"><span className="text-xs font-bold uppercase text-[#C2410C]">{t(booking.type)}</span><span className="rounded-full bg-[#F1E2D0] px-2 py-1 text-xs font-bold">{t(booking.status)}</span></div><p className="mt-1 font-bold">{t(booking.skill)} · {booking.area}</p><p className="mt-1 text-sm text-[#6B5446]">{booking.id} · ₹{booking.amount}</p><p className="mt-2 text-xs text-[#6B5446]">{booking.history.map((item) => `${t(item.status)} · ${new Date(item.at).toLocaleString()}`).join("  →  ")}</p></div>
              <div className="flex gap-2">
                {!["completed", "cancelled", "rejected"].includes(booking.status) ? <button onClick={() => action(booking.id, "cancel")} className="rounded-xl border px-3 py-2 text-sm font-bold">{t("Cancel")}</button> : null}
                {booking.status === "completed" && !booking.paid ? <button onClick={() => action(booking.id, "pay")} className="rounded-xl bg-[#C2410C] px-3 py-2 text-sm font-bold text-white">{t("DEMO Pay")}</button> : null}
                {booking.status === "completed" && booking.paid && !(data?.reviews || []).some((item: any) => item.bookingId === booking.id) ? <div className="flex gap-1"><select aria-label={t("Rating")} value={reviewRating} onChange={(event) => setReviewRating(event.target.value)} className="rounded-lg border px-2"><option value="5">5★</option><option value="4">4★</option><option value="3">3★</option><option value="2">2★</option><option value="1">1★</option></select><button onClick={() => review(booking.id)} className="rounded-xl border px-3 py-2 text-sm font-bold">{t("Review")}</button></div> : null}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-bold">{t("DEMO payment history & invoices")}</h2>
        <div className="mt-4 space-y-3">
          {(data?.payments || []).map((payment: CoopPayment) => {
            const booking = (data?.bookings || []).find((item: CoopBooking) => item.id === payment.bookingId);
            return <article key={payment.id} className="flex flex-col gap-3 rounded-2xl border border-[#f1e2d0] bg-white p-4 md:flex-row md:items-center md:justify-between"><div><p className="font-bold">{payment.id} · {payment.status}</p><p className="mt-1 text-sm text-[#6B5446]">{t(booking?.skill || "Service")} · {t("Gross")} ₹{payment.gross} · {t("Welfare")} ₹{payment.welfare} · {t("Insurance")} ₹{payment.insurance} · {t("Net earnings")} ₹{payment.net}</p></div><button onClick={() => downloadInvoice(payment, booking)} className="rounded-xl border px-3 py-2 text-sm font-bold">{t("Download invoice")}</button></article>;
          })}
        </div>
      </section>

      {selected ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 md:items-center">
          <div className="w-full max-w-lg rounded-[28px] bg-white p-6 shadow-2xl">
            <h2 className="text-xl font-bold">{t("Book")} {selected.name}</h2>
            <div className="mt-5 grid gap-3">
              <label className="text-sm font-bold">{t("Expected hours")}<input type="number" min="0.5" max="12" step="0.5" value={hours} onChange={(e) => setHours(e.target.value)} className="mt-1 w-full rounded-xl border px-4 py-3" /></label>
              {!emergency ? <label className="text-sm font-bold">{t("Schedule")}<input type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} className="mt-1 w-full rounded-xl border px-4 py-3" /></label> : null}
              <label className="text-sm font-bold">{t("Problem description")}<textarea value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 min-h-24 w-full rounded-xl border px-4 py-3" /></label>
              <label className="text-sm font-bold">{t("Payment method")}<select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="mt-1 w-full rounded-xl border px-4 py-3"><option value="UPI">UPI</option><option value="Card">{t("Card")}</option><option value="Net banking">{t("Net banking")}</option></select></label>
              <p className="rounded-xl bg-[#FFF8F0] p-3 text-sm">{t("Estimated service total: ₹{amount}", { amount: (selected.rate * Number(hours || 0) * (emergency ? 1 + Number(data?.cfg?.emergencySurcharge || 50) / 100 : 1)).toFixed(2) })}{emergency ? ` (${t("includes demo emergency surcharge")})` : ""}. {t("No money is charged in this demo.")}</p>
            </div>
            <div className="mt-5 flex gap-3"><button onClick={() => { setSelected(null); setEmergency(false); }} className="flex-1 rounded-xl border py-3 font-bold">{t("Close")}</button><button onClick={book} className="flex-1 rounded-xl bg-[#C2410C] py-3 font-bold text-white">{emergency ? t("Submit emergency") : t("Confirm booking")}</button></div>
          </div>
        </div>
      ) : null}
    </main>
  );
}

function distanceKm(center: [number, number], worker: CoopWorker) {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const [lat1, lon1] = center;
  const dLat = radians(worker.lat - lat1);
  const dLon = radians(worker.lng - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(radians(lat1)) * Math.cos(radians(worker.lat)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function downloadInvoice(payment: CoopPayment, booking?: CoopBooking) {
  const escape = (value: string) => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] || char);
  const html = `<!doctype html><html><meta charset="utf-8"><title>Artisan Connect DEMO invoice</title><body style="font:16px Arial;max-width:680px;margin:40px auto;color:#2A1A10"><h1>Artisan Connect</h1><h2>DEMO PAYMENT INVOICE</h2><p>Simulated transaction only — no real payment was processed.</p><p>Invoice: ${escape(payment.id)}<br>Booking: ${escape(payment.bookingId)}<br>Service: ${escape(booking?.skill || payment.service || "Service")}<br>Date: ${escape(new Date(payment.createdAt).toLocaleString())}</p><hr><p>Gross service amount: ₹${payment.gross.toFixed(2)}</p><p>Welfare contribution: ₹${payment.welfare.toFixed(2)}</p><p>Insurance contribution: ₹${payment.insurance.toFixed(2)}</p><h3>Worker net earnings: ₹${payment.net.toFixed(2)}</h3><p>Payment method: ${escape(payment.method)} · Status: ${escape(payment.status)}</p></body></html>`;
  const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `artisan-connect-invoice-${payment.id}.html`;
  link.click();
  URL.revokeObjectURL(url);
}
