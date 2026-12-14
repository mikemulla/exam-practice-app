import { useEffect, useState } from "react";
import api from "../lib/api";
import AdminLayout from "../components/AdminLayout";
import { ADMIN, errorText, fmtDate, initials, num } from "../lib/adminKit";
import "../styles/ads.css";

const naira = (n) => `₦${Number(n || 0).toLocaleString("en-NG")}`;
const STATUS = { success: "Paid", pending: "Not finished", failed: "Failed" };
const FILTERS = [["", "All"], ["success", "Paid"], ["pending", "Not finished"], ["failed", "Failed"]];
const CHANNEL = { card: "Card", bank_transfer: "Transfer", ussd: "USSD", bank: "Bank", mobile_money: "Mobile money", qr: "QR" };

// /admin-payments: ₦1,000 ad-free payments from Paystack.
export default function AdminPaymentsPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");
  useEffect(() => {
    let alive = true;
    api.get(`/api/billing/admin/payments${filter ? `?status=${filter}` : ""}`, ADMIN)
      .then((r) => { if (alive) { setData(r.data); setError(""); } })
      .catch((e) => alive && setError(errorText(e, "Couldn't load payments.")));
    return () => { alive = false; };
  }, [filter]);

  const t = data?.totals;
  const kpis = t ? [
    { label: "Paid this month", value: naira(t.thisMonthNaira), note: `${num(t.thisMonthCount)} payment${t.thisMonthCount === 1 ? "" : "s"}` },
    { label: "Paid all time", value: naira(t.revenueNaira), note: `about ${naira(t.afterFeesNaira)} after Paystack fees` },
    { label: "Students ad-free now", value: num(t.activeAdFree), note: `${naira(data.priceNaira)} for ${data.periodDays} days` },
    { label: "Payments", value: num(t.paidCount), note: "completed" },
  ] : [];

  return (
    <AdminLayout title="Payments" subtitle="Students pay on Paystack to remove ads for 30 days. Money settles to your bank from Paystack, usually the next working day.">
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {error && <div className="adm-note bad">{error}</div>}
        {!data && !error && <div className="adm-card"><p className="adm-empty">Loading…</p></div>}
        {data && !data.payments && (
          <div className="ap-off">Payments are switched off: the server has no Paystack secret key yet. Add <b>PAYSTACK_SECRET_KEY</b> in Render → Environment, then redeploy.</div>
        )}
        {data && (
          <>
            <div className="ap-kpis">
              {kpis.map((k) => (
                <div key={k.label} className="ap-kpi"><small>{k.label}</small><b>{k.value}</b><em>{k.note}</em></div>
              ))}
            </div>
            <section className="adm-card flush" aria-label="Payments">
              <div style={{ padding: "16px 18px 0", display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <h2 className="adm-h" style={{ marginRight: "auto" }}>Latest payments</h2>
                {FILTERS.map(([id, label]) => (
                  <button key={id || "all"} type="button" className={`adm-btn sm${filter === id ? " pri" : ""}`} onClick={() => setFilter(id)}>{label}</button>
                ))}
              </div>
              {data.list.length === 0 ? <p className="adm-empty">No payments yet.</p> : (
                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead><tr><th>Student</th><th className="num">Amount</th><th>Status</th><th className="nowrap">Paid with</th><th className="nowrap">Date</th><th className="nowrap">Ad-free until</th><th>Reference</th></tr></thead>
                    <tbody>
                      {data.list.map((p) => (
                        <tr key={p.id}>
                          <td>
                            <div className="adm-person">
                              <span className="adm-avatar" aria-hidden="true">{initials(p.user.name || "?")}</span>
                              <span><b>{p.user.name || "Unknown"}</b><small className="adm-sub">{p.user.email}</small></span>
                            </div>
                          </td>
                          <td className="num"><b>{naira(p.amountNaira)}</b></td>
                          <td><span className={`ap-status ${p.status}`} title={p.failReason || undefined}>{STATUS[p.status] || p.status}</span></td>
                          <td className="nowrap">{CHANNEL[p.channel] || p.channel || "—"}</td>
                          <td className="nowrap">{fmtDate(p.paidAt || p.createdAt, true)}</td>
                          <td className="nowrap">{p.grantedUntil ? fmtDate(p.grantedUntil) : "—"}</td>
                          <td className="nowrap"><small className="adm-sub">{p.reference}</small></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </AdminLayout>
  );
}
