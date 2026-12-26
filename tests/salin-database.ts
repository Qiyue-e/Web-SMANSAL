/** Setiap file test memakai salinan database contohnya sendiri, jadi tidak saling memengaruhi. */
import { basename } from "node:path";
import pg from "pg";
import { expect } from "vitest";

const induk = new URL(process.env.DATABASE_URL!), asal = induk.pathname.slice(1);
if (!asal.endsWith("_test")) throw new Error("Bukan database uji");
const nama = `${asal}_${basename(expect.getState().testPath ?? "x").replace(/\W/g, "_")}`;
const pusat = new URL(induk); pusat.pathname = "/postgres";
const c = new pg.Client({ connectionString: pusat.href });
await c.connect();
await c.query("SELECT pg_advisory_lock(77)");
await c.query(`DROP DATABASE IF EXISTS "${nama}" WITH (FORCE)`);
await c.query(`CREATE DATABASE "${nama}" TEMPLATE "${asal}"`);
await c.end();
induk.pathname = `/${nama}`;
process.env.DATABASE_URL = induk.href;
