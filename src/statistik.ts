import posthog from "posthog-js";
import { polaJalur } from "./pemantau";
/** Statistik kunjungan tanpa cookie, tanpa identitas, dan tanpa isi halaman: hanya pola alamat, jenis perangkat, dan asal kunjungan.
 *  Klik, teks, rekaman layar, survei, dan skrip tambahan PostHog dimatikan. */
const RAHASIA = /^\/(reset-kata-sandi|verifikasi)(\/|$)/, BOLEH = new Set(["token", "distinct_id", "$session_id", "$window_id", "$device_id", "$insert_id", "$time", "$lib", "$lib_version", "$browser", "$browser_version", "$os", "$os_version", "$device_type", "$screen_width", "$screen_height", "$viewport_width", "$viewport_height", "$browser_language", "$host", "$pathname", "$current_url", "$referring_domain", "$process_person_profile"]);
let siap = false, terakhir = "";
export function mulai() {
  if (siap) return; siap = true;
  posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY!, {
    api_host: "/ph", ui_host: "https://us.posthog.com", defaults: "2026-08-30", rewriteRequestPath: (u) => { u.pathname = u.pathname.replace(/\/+$/, ""); return u; },
    autocapture: false, capture_pageview: false, capture_pageleave: false, capture_performance: false, capture_dead_clicks: false, capture_exceptions: false, capture_heatmaps: false, rageclick: false,
    disable_session_recording: true, disable_surveys: true, disable_external_dependency_loading: true, advanced_disable_flags: true, person_profiles: "never", persistence: "sessionStorage", respect_dnt: true, save_campaign_params: false, save_referrer: false, internal_or_test_user_hostname: null,
    before_send: (e) => { if (!e || e.event !== "$pageview") return null; const p = polaJalur(String(e.properties.$pathname ?? "/")); return { ...e, $set: undefined, $set_once: undefined, properties: { ...Object.fromEntries(Object.entries(e.properties).filter(([k]) => BOLEH.has(k))), $pathname: p, $current_url: location.origin + p, $geoip_disable: true, $ip: null } }; },
  });
  halaman(location.pathname);
}
export function halaman(jalur: string) { if (!siap || jalur === terakhir || RAHASIA.test(jalur)) return; terakhir = jalur; posthog.capture("$pageview", { $pathname: jalur }); }
