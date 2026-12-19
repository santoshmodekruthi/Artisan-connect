"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BriefcaseBusiness, IndianRupee, ShieldCheck, ToggleLeft, ToggleRight } from "lucide-react";
import { coopGet, coopPost, type CoopBooking, type CoopPayment } from "@/lib/coopApi";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { useAuth } from "@/context/AuthContext";
import { useT } from "@/context/LanguageContext";

export default function WorkerPage() {
  const { signOut } = useAuth();
  const { tx: t } = useT();
  const [data, setData] = useState<any>(null);
  const [message, setMessage] = useState("");
  const [rate, setRate] = useState("");
  const [bio, setBio] = useState("");

  const load = async () => {
    const next = await coopGet();
    setData(next);
    const worker = next.workers?.[0];
    if (worker) { setRate(String(worker.rate)); setBio(worker.bio || ""); }
  };
  useEffect(() => { load().catch((error) => setMessage(error.message)); }, []);

  const updateStatus = async (bookingId: string, status: string) => {
    try { await coopPost("status", { bookingId, status }); setMessage(`Booking moved to ${status}`); await load(); } catch (error) { setMessage(error instanceof Error ? error.message : "Update failed"); }
  };
  const saveProfile = async () => {
    try { await coopPost("profile", { rate, bio, available: data?.workers?.[0]?.available }); setMessage("Profile saved"); await load(); } catch (error) { setMessage(error instanceof Error ? error.message : "Save failed"); }
  };
  const toggleAvailable = async () => {
    const worker = data?.workers?.[0];
    try { await coopPost("profile", { available: !worker.available, rate, bio }); await load(); } catch (error) { setMessage(error instanceof Error ? error.message : "Could not update availability"); }
  };

  const worker = data?.workers?.[0];
  const payments: CoopPayment[] = data?.payments || [];
  const gross = payments.reduce((sum, payment) => sum + payment.gross, 0);
  const welfare = payments.reduce((sum, payment) => sum + payment.welfare, 0);
  const insurance = payments.reduce((sum, payment) => sum + payment.insurance, 0);
  const net = payments.reduce((sum, payment) => sum + payment.net, 0);
  const bookings: CoopBooking[] = [...(data?.bookings || [])].sort((a, b) => Number(b.emergency) - Number(a.emergency) || a.date.localeCompare(b.date));

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-5 pb-16 pt-5 md:px-8">
      <header className="flex items-center justify-between rounded-[28px] border border-[#f1e2d0] bg-white px-4 py-3 shadow-sm"><Link href="/" className="font-bold text-[#C2410C]">Artisan Connect</Link><div className="flex items-center gap-2"><LanguageSwitcher /><button onClick={() => { void signOut().then(() => window.location.assign("/")); }} className="rounded-full border px-3 py-2 text-sm font-bold">Sign out</button></div></header>
      <section className="mt-6 grid gap-4 md:grid-cols-4">
        {[["Gross", gross], ["Welfare", welfare], ["Insurance", insurance], ["Net earnings", net]].map(([label, value]) => <article key={String(label)} className="rounded-[24px] bg-[#27346A] p-5 text-white"><p className="text-sm text-white/70">{t(String(label))}</p><p className="mt-2 text-2xl font-bold">₹{Number(value).toLocaleString("en-IN")}</p></article>)}
      </section>
      {message ? <p className="mt-5 rounded-2xl bg-[#FFF8E8] px-4 py-3 text-sm font-semibold">{message}</p> : null}
      <div className="mt-6 grid gap-6 lg:grid-cols-[.7fr_1.3fr]">
        <section className="rounded-[28px] border border-[#f1e2d0] bg-white p-5">
          <div className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-[#2F6B4F]" /><h2 className="text-xl font-bold">{t("My profile")}</h2></div>
          {worker ? <div className="mt-4"><p className="font-bold">{worker.name}</p><p className="mt-1 text-sm text-[#6B5446]">{t(worker.skill)} · {worker.coop}</p><span className="mt-3 inline-flex rounded-full bg-[#EAF7F0] px-3 py-1 text-xs font-bold text-[#2F6B4F]">{t(worker.status)}</span></div> : null}
          <label className="mt-5 block text-sm font-bold">{t("Hourly rate")}<input value={rate} onChange={(e) => setRate(e.target.value)} type="number" className="mt-1 w-full rounded-xl border px-4 py-3" /></label>
          <label className="mt-4 block text-sm font-bold">{t("Profile description")}<textarea value={bio} onChange={(e) => setBio(e.target.value)} className="mt-1 min-h-24 w-full rounded-xl border px-4 py-3" /></label>
          <button onClick={saveProfile} className="mt-4 w-full rounded-xl bg-[#C2410C] py-3 font-bold text-white">{t("Save profile")}</button>
          {worker ? <button onClick={toggleAvailable} disabled={worker.status !== "verified"} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border py-3 font-bold disabled:opacity-40">{worker.available ? <ToggleRight className="h-5 w-5 text-[#2F6B4F]" /> : <ToggleLeft className="h-5 w-5" />} {t(worker.available ? "Available" : "Unavailable")}</button> : null}
        </section>
        <section className="rounded-[28px] border border-[#f1e2d0] bg-white p-5">
          <div className="flex items-center gap-2"><BriefcaseBusiness className="h-5 w-5 text-[#C2410C]" /><h2 className="text-xl font-bold">{t("Booking requests")}</h2></div>
          <div className="mt-4 space-y-3">
            {bookings.map((booking) => (
              <article key={booking.id} className="rounded-2xl border border-[#f1e2d0] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-bold">{t(booking.skill)} · {booking.area}</p><p className="mt-1 text-sm text-[#6B5446]">{booking.id} · ₹{booking.amount} · {t(booking.type)}</p></div><span className="rounded-full bg-[#F1E2D0] px-2 py-1 text-xs font-bold">{t(booking.status)}</span></div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {booking.status === "pending" ? <><button onClick={() => updateStatus(booking.id, "accepted")} className="rounded-xl bg-[#C2410C] px-3 py-2 text-sm font-bold text-white">{t("Accept")}</button><button onClick={() => updateStatus(booking.id, "rejected")} className="rounded-xl border px-3 py-2 text-sm font-bold">{t("Reject")}</button></> : null}
                  {booking.status === "accepted" ? <button onClick={() => updateStatus(booking.id, "assigned")} className="rounded-xl bg-[#27346A] px-3 py-2 text-sm font-bold text-white">{t("Assign")}</button> : null}
                  {booking.status === "assigned" ? <button onClick={() => updateStatus(booking.id, "in_progress")} className="rounded-xl bg-[#27346A] px-3 py-2 text-sm font-bold text-white">{t("Start job")}</button> : null}
                  {booking.status === "in_progress" ? <button onClick={() => updateStatus(booking.id, "completed")} className="rounded-xl bg-[#2F6B4F] px-3 py-2 text-sm font-bold text-white">{t("Complete")}</button> : null}
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
      <section className="mt-6 rounded-[28px] border border-[#f1e2d0] bg-white p-5"><div className="flex items-center gap-2"><IndianRupee className="h-5 w-5 text-[#C2410C]" /><h2 className="text-xl font-bold">{t("Payment history & welfare ledger")}</h2></div><div className="mt-4 space-y-2">{payments.map((payment) => <article key={payment.id} className="rounded-xl bg-[#FFF8F0] p-3 text-sm"><p className="font-bold">{payment.id} · {t(payment.status)}</p><p className="mt-1">{t("Gross")} ₹{payment.gross} − {t("Welfare")} ₹{payment.welfare} − {t("Insurance")} ₹{payment.insurance} = <strong>{t("Net earnings")} ₹{payment.net}</strong></p><p className="mt-1 text-xs text-[#6B5446]">{new Date(payment.createdAt).toLocaleString()}</p></article>)}</div></section>
      <section className="mt-6 rounded-[28px] border border-[#f1e2d0] bg-white p-5"><h2 className="text-xl font-bold">{t("Customer reviews")}</h2><div className="mt-4 space-y-2">{(data?.reviews || []).map((review: any) => <article key={review.id} className="rounded-xl bg-[#FFF8F0] p-3 text-sm"><p className="font-bold">{review.rating} / 5 stars</p><p className="mt-1">{review.text || t("No written comment")}</p></article>)}{!(data?.reviews || []).length ? <p className="text-sm text-[#6B5446]">{t("Reviews from paid completed bookings will appear here.")}</p> : null}</div></section>
    </main>
  );
}
