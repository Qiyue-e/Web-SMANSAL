import { layani } from "@/fitur/inti/rute";
import { semuaRute } from "@/fitur/semua-rute";

export const dynamic = "force-dynamic";
const tangani = (req: Request) => layani(semuaRute, req);
export { tangani as DELETE, tangani as GET, tangani as PATCH, tangani as POST, tangani as PUT };
