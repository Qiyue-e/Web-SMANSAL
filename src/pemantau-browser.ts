import * as Sentry from "@sentry/nextjs";
import { JALUR_PEMANTAU, PENGATURAN, saring } from "./pemantau";
Sentry.init({ ...PENGATURAN, tunnel: JALUR_PEMANTAU, transportOptions: { fetchOptions: { credentials: "omit" } }, beforeSend: (e) => saring(e, false) });
