import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  MapPin,
  Package,
  Search,
  Ship,
  ShieldCheck,
} from "lucide-react";
import heroMaritimeImg from "../../assets/hero_maritime_cargo_1795923863567..jpg";
import warehousePackingImg from "../../assets/cargo_warehouse_packing_1795923863826.jpg";
import { PublicHeader } from "../../components/layout/PublicHeader";
import { BoxStatusLabel } from "../../components/ui/StatusText";
import api from "../../services/api";
import {
  BOX_RATES,
  BOX_SIZES,
  BOX_SIZE_SPECS,
  BOX_STATUS_ORDER,
  ORIGIN_COUNTRIES,
} from "../../utils/constants";
import { formatDateShort, formatPHP } from "../../utils/format";
import { validateTrackingNumber } from "../../utils/validators";

const SAMPLE_NUMBERS = [
  "PP-20261124-K7M2X9",
  "PP-20261008-A8K3M2",
  "PP-20261022-C2N6W5",
  "PP-20260906-J2R7C4",
];

export function PublicTrackingPage() {
  const [query, setQuery] = useState("PP-20261124-K7M2X9");
  const [searchedCode, setSearchedCode] = useState("PP-20261124-K7M2X9");
  const [formatError, setFormatError] = useState(null);
  const [notFoundError, setNotFoundError] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [settings, setSettings] = useState({
    companyName: "PadalaPauwi Cargo",
    supportHotline: "+63 2 8555 0199",
    rates: BOX_RATES,
  });

  const lookupTracking = async (code) => {
    const clean = String(code || "").trim().toUpperCase();
    const fmtErr = validateTrackingNumber(clean);
    if (fmtErr) {
      setFormatError(fmtErr);
      setNotFoundError("");
      setSearchedCode("");
      setResult(null);
      return;
    }

    setFormatError(null);
    setNotFoundError("");
    setSearchedCode(clean);
    setLoading(true);
    try {
      const { data } = await api.get(`/tracking/${encodeURIComponent(clean)}`);
      setResult(data);
    } catch (err) {
      setResult(null);
      setNotFoundError(err.response?.data?.message || "Tracking number not found.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    lookupTracking("PP-20261124-K7M2X9");
    api
      .get("/settings")
      .then((res) => {
        if (res.data?.settings) setSettings(res.data.settings);
      })
      .catch(() => {});
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    const normalized = query.trim().toUpperCase();
    setQuery(normalized);
    lookupTracking(normalized);
  };

  const handleQuickLookup = (code) => {
    setQuery(code);
    lookupTracking(code);
  };

  const activeStepIdx = result ? BOX_STATUS_ORDER.indexOf(result.status) : -1;

  const getStageDate = (idx) => {
    if (!result || idx > activeStepIdx) return "Pending";
    if (idx === 0) return formatDateShort(result.booked_at);
    const matchingLog = (result.timeline || []).find(
      (item) => item.new_status === BOX_STATUS_ORDER[idx]
    );
    if (matchingLog?.timestamp) return formatDateShort(matchingLog.timestamp);
    if (idx === 3 && result.eta) return formatDateShort(result.eta);
    if (idx === 4) return "Dispatched locally";
    if (idx === 5) return "Delivered";
    return "Completed";
  };

  return (
    <div className="min-h-screen bg-[var(--pp-canvas)] text-[var(--pp-text)] flex flex-col">
      <PublicHeader />

      {/* Hero + Tracking Lookup */}
      <section id="track" className="bg-[var(--pp-surface)] border-b border-[var(--pp-line)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-semibold text-[var(--pp-accent)] tracking-wide mb-3">
              Balikbayan Box Tracking &amp; Overseas Booking
            </p>
            <h1
              className="text-3xl sm:text-5xl font-bold tracking-tight text-[var(--pp-primary)] leading-[1.12] font-display"
              style={{ textWrap: "balance" }}
            >
              Know exactly where your family’s balikbayan box is at every port.
            </h1>
            <p className="mt-4 text-base text-[var(--pp-muted)] max-w-2xl leading-relaxed">
              From overseas pickup to Manila, Cebu, or Davao customs clearance and provincial
              doorstep delivery—track any shipment instantly with one tracking number.
            </p>

            {/* Tracking Search Form */}
            <form
              onSubmit={handleSearch}
              className="mt-8 flex flex-col sm:flex-row gap-3 max-w-xl"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[var(--pp-muted)] absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    if (formatError) setFormatError(null);
                  }}
                  placeholder="PP-20261124-K7M2X9"
                  className={`w-full pl-10 pr-4 py-3 text-sm font-mono uppercase bg-[var(--pp-input-bg)] text-[var(--pp-text)] border rounded-md focus:outline-none focus:ring-2 ${
                    formatError
                      ? "border-red-500 focus:ring-red-500/30"
                      : "border-[var(--pp-line)] focus:ring-[var(--pp-accent)]/30 focus:border-[var(--pp-accent)]"
                  }`}
                />
                {formatError ? (
                  <p className="text-xs text-red-600 dark:text-red-400 mt-1.5 font-medium">
                    {formatError}
                  </p>
                ) : (
                  <p className="text-[11px] text-[var(--pp-muted)] mt-1.5">
                    Format: PP-YYYYMMDD-XXXXXX (letters and numbers, automatically uppercased)
                  </p>
                )}
              </div>
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-3 h-[46px] text-sm font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {loading ? "Checking..." : "Track Box"}
              </button>
            </form>

            {/* Sample tracking links from seeded MySQL boxes */}
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--pp-muted)]">
              <span>Sample tracking numbers:</span>
              {SAMPLE_NUMBERS.map((num, i) => (
                <React.Fragment key={num}>
                  {i > 0 && <span aria-hidden="true">·</span>}
                  <button
                    type="button"
                    onClick={() => handleQuickLookup(num)}
                    className="font-mono text-[var(--pp-primary)] hover:text-[var(--pp-accent)] underline underline-offset-2"
                  >
                    {num}
                  </button>
                </React.Fragment>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 relative rounded-lg overflow-hidden border border-[var(--pp-line)] min-h-[280px] bg-[#0F2744]">
            <img
              src={heroMaritimeImg}
              alt="Maritime container port loading balikbayan cargo"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0F2744]/85 via-[#0F2744]/25 to-transparent flex items-end p-6">
              <div className="text-white">
                <div className="text-xs font-medium text-teal-300">
                  10 OFW Origin Hubs · Nationwide PH Delivery
                </div>
                <div className="text-lg font-semibold font-display mt-1">
                  Transparent Container &amp; Door-to-Door Milestones
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Public Tracking Result Panel */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 w-full">
        {searchedCode && !result && !formatError && !loading && (
          <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-6 text-center">
            <Package className="w-8 h-8 text-[var(--pp-muted)] mx-auto mb-2" />
            <h2 className="text-base font-semibold">
              {notFoundError || "Tracking number not found."}
            </h2>
            <p className="text-sm text-[var(--pp-muted)] mt-1">
              No shipment record matches <span className="font-mono">{searchedCode}</span>. Ensure
              your backend API and MySQL database are running.
            </p>
          </div>
        )}

        {result && (
          <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg overflow-hidden">
            <div className="px-6 py-5 border-b border-[var(--pp-line)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div className="text-xs text-[var(--pp-muted)]">Public Tracking Result</div>
                <div className="flex flex-wrap items-center gap-3 mt-1">
                  <h2 className="text-xl font-bold font-mono text-[var(--pp-primary)]">
                    {result.tracking_number}
                  </h2>
                  <span className="opacity-30" aria-hidden="true">
                    /
                  </span>
                  <BoxStatusLabel status={result.status} />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 text-sm">
                <div>
                  <div className="text-xs text-[var(--pp-muted)]">Destination Province</div>
                  <div className="font-semibold flex items-center gap-1.5 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-[var(--pp-accent)]" />
                    <span>{result.destination_province || "Philippines"}</span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[var(--pp-muted)]">Batch Estimated Arrival</div>
                  <div className="font-mono font-semibold mt-0.5">
                    {result.eta ? formatDateShort(result.eta) : "Awaiting Batch Assignment"}
                  </div>
                </div>
              </div>
            </div>

            {/* 6-Step Public Timeline */}
            <div className="p-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                {BOX_STATUS_ORDER.map((stage, idx) => {
                  const isDone = idx <= activeStepIdx;
                  const isCurrent = idx === activeStepIdx;
                  return (
                    <div
                      key={stage}
                      className={`p-4 rounded-md border transition-colors ${
                        isCurrent
                          ? "border-[var(--pp-accent)] bg-[var(--pp-primary-soft)]"
                          : isDone
                          ? "border-emerald-500/40 bg-emerald-500/10"
                          : "border-[var(--pp-line)] bg-[var(--pp-subtle)]"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-mono text-xs text-[var(--pp-muted)]">
                          0{idx + 1}
                        </span>
                        <CheckCircle2
                          className={`w-4 h-4 ${
                            isDone ? "text-[var(--pp-accent)]" : "opacity-25"
                          }`}
                        />
                      </div>
                      <div
                        className={`text-sm font-semibold capitalize ${
                          isDone ? "text-[var(--pp-text)]" : "text-[var(--pp-muted)]"
                        }`}
                      >
                        {stage}
                      </div>
                      <div className="text-xs font-mono text-[var(--pp-muted)] mt-1">
                        {getStageDate(idx)}
                      </div>
                    </div>
                  );
                })}
              </div>

              {(result.timeline || []).length > 0 && (
                <div className="mt-5 pt-4 border-t border-[var(--pp-line)]">
                  <div className="text-xs font-semibold text-[var(--pp-muted)] mb-2">
                    Recorded Milestone Logs
                  </div>
                  <div className="space-y-1.5">
                    {result.timeline.map((item, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between text-xs py-1 border-b border-[var(--pp-line)] last:border-b-0"
                      >
                        <span className="capitalize font-medium">
                          {item.new_status || item.action}
                        </span>
                        <span className="font-mono text-[var(--pp-muted)]">{item.timestamp}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-5 pt-4 border-t border-[var(--pp-line)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[var(--pp-muted)]">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[var(--pp-accent)] shrink-0" />
                  <span>
                    For recipient privacy under RA 10173, payment totals, declared contents, and
                    home addresses are hidden on public tracking.
                  </span>
                </div>
                <Link
                  to="/login"
                  className="text-[var(--pp-primary)] font-semibold hover:underline whitespace-nowrap"
                >
                  Sender login for full details →
                </Link>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 py-10 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg overflow-hidden">
          <div className="lg:col-span-5 min-h-[260px] bg-[var(--pp-subtle)]">
            <img
              src={warehousePackingImg}
              alt="Warehouse staff scanning and consolidating balikbayan boxes"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
            <h2 className="text-2xl font-bold text-[var(--pp-primary)] font-display">
              Built for OFW Senders, Families, and Forwarders
            </h2>
            <p className="text-sm text-[var(--pp-muted)] mt-2 max-w-xl">
              Every box receives a permanent tracking code at booking—independent of which container
              batch carries it—so schedules stay accurate even if a box moves to the next vessel.
            </p>
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-[var(--pp-line)]">
              <div>
                <div className="text-xs font-mono text-[var(--pp-accent)] font-semibold">
                  01. Book Online
                </div>
                <div className="text-sm font-semibold mt-1">Instant Tracking ID</div>
                <p className="text-xs text-[var(--pp-muted)] mt-1 leading-relaxed">
                  Register recipients across 80+ Philippine provinces and schedule overseas pickup.
                </p>
              </div>
              <div>
                <div className="text-xs font-mono text-[var(--pp-accent)] font-semibold">
                  02. Batch Consolidation
                </div>
                <div className="text-sm font-semibold mt-1">Container Tracking</div>
                <p className="text-xs text-[var(--pp-muted)] mt-1 leading-relaxed">
                  Boxes are grouped into scheduled sea freight containers with clear cutoff and ETA
                  dates.
                </p>
              </div>
              <div>
                <div className="text-xs font-mono text-[var(--pp-accent)] font-semibold">
                  03. Verified Delivery
                </div>
                <div className="text-sm font-semibold mt-1">Provincial Doorstep</div>
                <p className="text-xs text-[var(--pp-muted)] mt-1 leading-relaxed">
                  Families track customs clearance and local courier dispatch without creating an
                  account.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Box Rates & Corridors */}
      <section id="rates" className="max-w-7xl mx-auto px-4 sm:px-6 py-10 w-full">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-[var(--pp-primary)] font-display">
              Standard Balikbayan Box Rates
            </h2>
            <p className="text-sm text-[var(--pp-muted)] mt-1">
              Flat-rate sea cargo pricing in Philippine Pesos (PHP) across all major OFW origin
              hubs.
            </p>
          </div>
          <Link
            to="/register"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--pp-accent)] hover:underline"
          >
            <span>Book a pickup now</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {BOX_SIZES.map((size) => (
            <div
              key={size}
              className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-6 flex flex-col justify-between"
            >
              <div>
                <div className="text-sm font-semibold text-[var(--pp-primary)]">{size} Box</div>
                <div className="text-xs text-[var(--pp-muted)] mt-1">{BOX_SIZE_SPECS[size]}</div>
              </div>
              <div className="mt-6 pt-4 border-t border-[var(--pp-line)] flex items-baseline justify-between">
                <span className="text-2xl font-bold font-mono text-[var(--pp-primary)]">
                  {formatPHP(settings.rates?.[size] ?? BOX_RATES[size])}
                </span>
                <span className="text-xs text-[var(--pp-muted)]">per box</span>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg px-6 py-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--pp-muted)]">
          <span className="font-semibold text-[var(--pp-text)] flex items-center gap-1.5">
            <Ship className="w-4 h-4 text-[var(--pp-accent)]" />
            Active Origin Hubs:
          </span>
          {ORIGIN_COUNTRIES.map((c, idx) => (
            <React.Fragment key={c.code}>
              {idx > 0 && <span className="opacity-40">·</span>}
              <span>
                {c.name} ({c.code})
              </span>
            </React.Fragment>
          ))}
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="mt-auto bg-[var(--pp-surface)] border-t border-[var(--pp-line)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--pp-muted)]">
          <div>
            {settings.companyName} · Support: {settings.supportHotline}
          </div>
          <div className="flex items-center gap-5">
            <Link to="/login" className="hover:text-[var(--pp-text)]">
              Staff &amp; Sender Sign In
            </Link>
            <Link to="/register" className="hover:text-[var(--pp-text)]">
              OFW Sender Registration
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
