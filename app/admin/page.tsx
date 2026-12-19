"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, BriefcaseBusiness, IndianRupee, Settings, Users } from "lucide-react";
import { coopGet, coopPost } from "@/lib/coopApi";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { useAuth } from "@/context/AuthContext";
import { useT } from "@/context/LanguageContext";

export default function AdminPage() {
  const [data, setData] = useState<any>(null);
  const [message, setMessage] = useState("");
  const [welfare, setWelfare] = useState("5");
  const [insurance, setInsurance] = useState("2");
  const [emergency, setEmergency] = useState("50");
  const [newService, setNewService] = useState("");
  const [newCoop, setNewCoop] = useState("");
  const { signOut } = useAuth();
  const { tx: t } = useT();

  const load = async () => {
    const next = await coopGet();
    setData(next);
    setWelfare(String(next.cfg.welfare));
    setInsurance(String(next.cfg.insurance));
    setEmergency(String(next.cfg.emergencySurcharge));
  };
  useEffect(() => { load().catch((error) => setMessage(error.message)); }, []);

  const verify = async (workerId: string, status: "verified" | "rejected" | "suspended", reason = "") => {
    try { await coopPost("verify", { workerId, status, reason }); setMessage(`Worker ${status}`); await load(); } catch (error) { setMessage(error instanceof Error ? error.message : "Update failed"); }
  };
  const saveConfig = async () => {
    try { await coopPost("config", { welfare: Number(welfare), insurance: Number(insurance), emergencySurcharge: Number(emergency) }); setMessage("Welfare and insurance configuration saved"); await load(); } catch (error) { setMessage(error instanceof Error ? error.message : "Save failed"); }
  };
  const updateCatalog = async (kind: "service" | "cooperative", operation: "add" | "remove", name: string) => {
    try { await coopPost("catalog", { kind, operation, name }); setMessage(`${kind} ${operation}ed`); await load(); } catch (error) { setMessage(error instanceof Error ? error.message : "Catalog update failed"); }
  };

  const workers = data?.workers || [];
  const bookings = data?.bookings || [];
  const payments = data?.payments || [];
  const verified = workers.filter((worker: any) => worker.status === "verified").length;
  const pending = workers.filter((worker: any) => worker.status === "pending").length;
  const paymentValue = payments.reduce((sum: number, payment: any) => sum + payment.gross, 0);
  const activeBookings = bookings.filter((booking: any) => ["accepted", "assigned", "in_progress"].includes(booking.status)).length;
  const emergencyBookings = bookings.filter((booking: any) => booking.emergency).length;
  const completedBookings = bookings.filter((booking: any) => booking.status === "completed").length;
  const customers = (data?.users || []).filter((item: any) => item.role === "customer").length;
  const welfareTotal = payments.reduce((sum: number, payment: any) => sum + payment.welfare, 0);
  const insuranceTotal = payments.reduce((sum: number, payment: any) => sum + payment.insurance, 0);
  const employmentGenerated = workers.reduce((sum: number, worker: any) => sum + (worker.jobs || 0), 0);
  const utilizedWorkers = new Set(bookings.filter((booking: any) => ["accepted", "assigned", "in_progress"].includes(booking.status)).map((booking: any) => booking.workerId)).size;
  const utilization = verified ? Math.round(utilizedWorkers / verified * 100) : 0;
  const serviceDemand = (data?.services || []).map((service: string) => ({
    service,
    count: bookings.filter((booking: any) => booking.skill === service).length,
  })).sort((a: any, b: any) => b.count - a.count);

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-5 pb-16 pt-5 md:px-8">
      <header className="flex items-center justify-between rounded-[28px] border border-[#f1e2d0] bg-white px-4 py-3 shadow-sm"><Link href="/" className="font-bold text-[#C2410C]">{t("Artisan Connect")}</Link><div className="flex items-center gap-2"><LanguageSwitcher /><button onClick={() => { void signOut().then(() => window.location.assign("/")); }} className="rounded-full border px-3 py-2 text-sm font-bold">{t("Sign out")}</button></div></header>
      <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[["Workers", workers.length], ["Verified", verified], ["Pending", pending], ["Customers", customers], ["Cooperatives", (data?.coops || []).length], ["All bookings", bookings.length], ["Active jobs", activeBookings], ["Emergency", emergencyBookings], ["Completed", completedBookings], ["Payment value", `₹${paymentValue}`], ["Worker utilization", `${utilization}%`], ["Employment generated", employmentGenerated]].map(([label, value]) => <article key={String(label)} className="rounded-[24px] bg-[#27346A] p-5 text-white"><p className="text-sm text-white/70">{t(String(label))}</p><p className="mt-2 text-2xl font-bold">{value}</p></article>)}
      </section>
      <section className="mt-6 rounded-[28px] border border-[#f1e2d0] bg-white p-5"><h2 className="text-xl font-bold">{t("Customer accounts")}</h2><div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{(data?.users || []).filter((item: any) => item.role === "customer").map((customer: any) => <article key={customer.id} className="rounded-xl bg-[#FFF8F0] p-3 text-sm"><p className="font-bold">{customer.name}</p><p className="mt-1 text-[#6B5446]">{customer.email}</p><p className="mt-1 text-xs">{bookings.filter((booking: any) => booking.customerId === customer.id).length} bookings</p></article>)}</div></section>
      {message ? <p className="mt-5 rounded-2xl bg-[#FFF8E8] px-4 py-3 text-sm font-semibold">{message}</p> : null}
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_.7fr]">
        <section className="rounded-[28px] border border-[#f1e2d0] bg-white p-5"><h2 className="text-xl font-bold">{t("Worker verification")}</h2><div className="mt-4 space-y-3">{workers.map((worker: any) => <article key={worker.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#f1e2d0] p-4"><div><p className="font-bold">{worker.name}</p><p className="mt-1 text-sm text-[#6B5446]">{t(worker.skill)} · {worker.coop} · {t(worker.status)}</p><p className="mt-1 text-xs text-[#6B5446]">Member ID: {worker.membershipId || "Not provided"} · Documents: {(worker.docs || []).join(", ") || "None attached"}{worker.verificationReason ? ` · Note: ${worker.verificationReason}` : ""}</p></div><div className="flex gap-2">{worker.status !== "verified" ? <button onClick={() => verify(worker.id, "verified")} className="rounded-xl bg-[#2F6B4F] px-3 py-2 text-sm font-bold text-white">{t("Approve / reactivate")}</button> : <button onClick={() => verify(worker.id, "suspended", window.prompt("Reason for suspension") || "Suspended by admin")} className="rounded-xl border px-3 py-2 text-sm font-bold">{t("Suspend")}</button>}{!["rejected", "suspended"].includes(worker.status) ? <button onClick={() => { const reason = window.prompt("Reason for rejection"); if (reason) void verify(worker.id, "rejected", reason); }} className="rounded-xl border px-3 py-2 text-sm font-bold">{t("Reject")}</button> : null}</div></article>)}</div></section>
        <section className="rounded-[28px] border border-[#f1e2d0] bg-white p-5"><div className="flex items-center gap-2"><Settings className="h-5 w-5 text-[#C2410C]" /><h2 className="text-xl font-bold">{t("Welfare configuration")}</h2></div><div className="mt-5 grid gap-3"><label className="text-sm font-bold">{t("Welfare %")}<input type="number" value={welfare} onChange={(e) => setWelfare(e.target.value)} className="mt-1 w-full rounded-xl border px-4 py-3" /></label><label className="text-sm font-bold">{t("Insurance %")}<input type="number" value={insurance} onChange={(e) => setInsurance(e.target.value)} className="mt-1 w-full rounded-xl border px-4 py-3" /></label><label className="text-sm font-bold">{t("Emergency surcharge %")}<input type="number" value={emergency} onChange={(e) => setEmergency(e.target.value)} className="mt-1 w-full rounded-xl border px-4 py-3" /></label><button onClick={saveConfig} className="rounded-xl bg-[#C2410C] py-3 font-bold text-white">{t("Save configuration")}</button></div></section>
      </div>
      <section className="mt-6 grid gap-6 lg:grid-cols-2">
        <article className="rounded-[28px] border border-[#f1e2d0] bg-white p-5"><h2 className="text-xl font-bold">All bookings</h2><div className="mt-4 space-y-2">{bookings.map((booking: any) => <div key={booking.id} className="flex justify-between rounded-xl bg-[#FFF8F0] p-3 text-sm"><span>{booking.id} · {booking.skill}</span><span className="font-bold">{booking.status}</span></div>)}</div></article>
        <article className="rounded-[28px] border border-[#f1e2d0] bg-white p-5"><h2 className="text-xl font-bold">Payments and welfare ledger</h2><div className="mt-4 space-y-2">{payments.map((payment: any) => <div key={payment.id} className="flex justify-between rounded-xl bg-[#FFF8F0] p-3 text-sm"><span>{payment.id}</span><span className="font-bold">Welfare ₹{payment.welfare} · Net ₹{payment.net}</span></div>)}</div></article>
      </section>
      <section className="mt-6 grid gap-6 lg:grid-cols-2">
        <article className="rounded-[28px] border border-[#f1e2d0] bg-white p-5"><h2 className="text-xl font-bold">{t("Cooperative & service management")}</h2><div className="mt-4 grid gap-3 sm:grid-cols-2"><form onSubmit={(event) => { event.preventDefault(); if (newCoop.trim()) { void updateCatalog("cooperative", "add", newCoop.trim()); setNewCoop(""); } }} className="flex gap-2"><input value={newCoop} onChange={(event) => setNewCoop(event.target.value)} placeholder={t("New cooperative")} className="min-w-0 flex-1 rounded-xl border px-3" /><button className="rounded-xl bg-[#C2410C] px-3 py-2 text-sm font-bold text-white">{t("Add")}</button></form><form onSubmit={(event) => { event.preventDefault(); if (newService.trim()) { void updateCatalog("service", "add", newService.trim()); setNewService(""); } }} className="flex gap-2"><input value={newService} onChange={(event) => setNewService(event.target.value)} placeholder={t("New service category")} className="min-w-0 flex-1 rounded-xl border px-3" /><button className="rounded-xl bg-[#C2410C] px-3 py-2 text-sm font-bold text-white">{t("Add")}</button></form></div><div className="mt-5 grid gap-5 sm:grid-cols-2"><div><h3 className="text-sm font-bold">{t("Societies")}</h3>{(data?.coops || []).map((coop: string) => <div key={coop} className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-[#FFF8F0] p-2 text-xs"><span>{coop}</span><button onClick={() => updateCatalog("cooperative", "remove", coop)} className="font-bold text-red-700">{t("Remove")}</button></div>)}</div><div><h3 className="text-sm font-bold">{t("Services")}</h3>{(data?.services || []).map((service: string) => <div key={service} className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-[#FFF8F0] p-2 text-xs"><span>{t(service)}</span><button onClick={() => updateCatalog("service", "remove", service)} className="font-bold text-red-700">{t("Remove")}</button></div>)}</div></div></article>
        <article className="rounded-[28px] border border-[#f1e2d0] bg-white p-5"><h2 className="text-xl font-bold">{t("DEMO demand forecast")}</h2><p className="mt-1 text-xs text-[#6B5446]">{t("Illustrative estimate based on available booking history; not an AI model or operational forecast.")}</p><div className="mt-5 space-y-3">{serviceDemand.map((item: any) => <div key={item.service}><div className="mb-1 flex justify-between text-xs"><span>{t(item.service)}</span><span>{item.count} {t("bookings")}</span></div><div className="h-2 overflow-hidden rounded-full bg-[#F1E2D0]"><div className="h-full rounded-full bg-[#C2410C]" style={{ width: `${Math.min(100, item.count * 25)}%` }} /></div></div>)}</div><div className="mt-5 flex justify-between border-t pt-4 text-sm"><span>{t("Total welfare")}</span><strong>₹{welfareTotal}</strong></div><div className="mt-2 flex justify-between text-sm"><span>{t("Total insurance contributions")}</span><strong>₹{insuranceTotal}</strong></div><div className="mt-2 flex justify-between text-sm"><span>{t("Below configured minimum hourly rate")}</span><strong>{workers.filter((worker: any) => worker.rate < (data?.cfg?.minWage || 0)).length}</strong></div></article>
      </section>
    </main>
  );
}
