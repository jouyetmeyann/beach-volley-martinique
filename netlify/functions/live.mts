import { getStore } from "@netlify/blobs";
import type { Config, Context } from "@netlify/functions";
import { timingSafeEqual } from "node:crypto";

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store, no-cache, must-revalidate",
    },
  });
}

function codesEqual(given: string, expected: string) {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (!given || !expected || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function authorised(req: Request) {
  const expected = Netlify.env.get("LMBV_ORGANISER_CODE") || "";
  const given = req.headers.get("x-organiser-code") || "";
  return codesEqual(given, expected);
}

function store() {
  return getStore({ name: "lmbv-live", consistency: "strong" });
}

type IndexItem = {
  id: string;
  name: string;
  category: string;
  date: string;
  place: string;
  updated: number;
  teamsF?: number;
  teamsM?: number;
};

function divCount(doc: Record<string, unknown>, key: string) {
  const divisions = doc.divisions as Record<string, { pairs?: Record<string, unknown>; teams?: Record<string, unknown> }> | undefined;
  const s = divisions?.[key];
  if (!s) return 0;
  const np = Object.keys(s.pairs || {}).length;
  return np || Object.keys(s.teams || {}).length;
}

function itemOf(doc: { id: string; meta?: Record<string, unknown>; divisions?: unknown; teams?: Record<string, unknown> }): IndexItem {
  const m = doc.meta || {};
  const teamsF = doc.divisions ? divCount(doc, "F") : 0;
  const teamsM = doc.divisions ? divCount(doc, "M") : Object.keys(doc.teams || {}).length;
  return {
    id: doc.id,
    name: String(m.name || ""),
    category: "Masculin / Féminin",
    date: String(m.date || ""),
    place: String(m.place || ""),
    updated: Number(m.updated || Date.now()),
    teamsF,
    teamsM,
  };
}

async function readIndex() {
  const idx = (await store().get("index", { type: "json", consistency: "strong" })) as IndexItem[] | null;
  return Array.isArray(idx) ? idx : [];
}

export default async (req: Request, context: Context) => {
  const id = (context.params?.id as string | undefined) || "";
  const method = req.method;
  const blobs = store();

  if (method === "POST" && !id) {
    if (!authorised(req)) return json({ ok: false, error: "code invalide" }, 401);
    return json({ ok: true });
  }

  if (method === "GET" && !id) {
    const tournaments = (await readIndex()).sort((a, b) => (b.updated || 0) - (a.updated || 0));
    return json({ tournaments });
  }

  if (method === "GET" && id) {
    const doc = await blobs.get(`t:${id}`, { type: "json", consistency: "strong" });
    if (!doc) return json({ error: "introuvable" }, 404);
    return json({ doc });
  }

  if (!authorised(req)) return json({ ok: false, error: "code invalide" }, 401);

  if (method === "PUT" && id) {
    let body: { doc?: Record<string, unknown> } & Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return json({ error: "document invalide" }, 400);
    }
    const doc = (body.doc || body) as { id?: string; meta?: Record<string, unknown> };
    if (!doc || typeof doc !== "object" || !doc.meta) return json({ error: "document invalide" }, 400);
    doc.id = id;
    doc.meta = doc.meta || {};
    doc.meta.updated = Date.now();
    await blobs.setJSON(`t:${id}`, doc);
    const idx = (await readIndex()).filter((t) => t.id !== id);
    idx.push(itemOf(doc as { id: string; meta?: Record<string, unknown> }));
    await blobs.setJSON("index", idx);
    return json({ ok: true, updated: doc.meta.updated });
  }

  if (method === "DELETE" && id) {
    await blobs.delete(`t:${id}`);
    await blobs.setJSON("index", (await readIndex()).filter((t) => t.id !== id));
    return json({ ok: true });
  }

  return json({ error: "méthode non supportée" }, 405);
};

export const config: Config = {
  path: ["/api/live", "/api/live/:id"],
  method: ["GET", "PUT", "POST", "DELETE"],
};
