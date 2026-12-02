import { getStore } from "@netlify/blobs";
import type { Config, Context } from "@netlify/functions";
import { timingSafeEqual } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_SECTIONS, DOC_FILES, publicPayload } from "../../classements-data.mjs";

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

type Access = { open: boolean; sections: Record<string, boolean>; updated: number };

async function readAccess(): Promise<Access> {
  const s = (await store().get("access", { type: "json", consistency: "strong" })) as Partial<Access> | null;
  const sections = { ...DEFAULT_SECTIONS, ...(s && s.sections ? s.sections : {}) };
  return { open: !s || s.open !== false, sections, updated: (s && s.updated) || 0 };
}

function canReadPublic(req: Request, access: Access, section?: string) {
  if (authorised(req)) return true;
  if (!access.open) return false;
  if (section && access.sections[section] === false) return false;
  return true;
}

function filterContent(access: Access, asOrganiser: boolean) {
  const raw = publicPayload();
  if (asOrganiser) return raw;
  const classements = raw.classements.filter((c) => access.sections[c.section] !== false);
  const calendar = access.sections.calendrier === false ? [] : raw.calendar;
  return { season: raw.season, classements, calendar, calendarNote: raw.calendarNote };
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

function findDocFile(name: string) {
  const bases = [
    join(process.cwd(), "docs"),
    join(process.cwd(), "beach-volley-martinique", "docs"),
    join(dirname(fileURLToPath(import.meta.url)), "../../docs"),
    join(dirname(fileURLToPath(import.meta.url)), "../docs"),
    join(dirname(fileURLToPath(import.meta.url)), "docs"),
  ];
  for (const dir of bases) {
    const p = join(dir, name);
    if (existsSync(p)) return p;
  }
  return "";
}

export default async (req: Request, context: Context) => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = req.method;
  const blobs = store();

  // ---------- Accès public / maintenance ----------
  if (path === "/api/public" || path.endsWith("/api/public")) {
    const access = await readAccess();
    const asOrg = authorised(req);
    if (method === "GET") {
      const allowed = canReadPublic(req, access);
      return json({
        open: access.open,
        sections: access.sections,
        updated: access.updated,
        maintenance: !access.open,
        asOrganiser: asOrg,
        content: allowed ? filterContent(access, asOrg) : null,
      }, allowed ? 200 : 403);
    }
    if (method === "PUT" || method === "POST") {
      if (!asOrg) return json({ ok: false, error: "code invalide" }, 401);
      let body: { open?: boolean; sections?: Record<string, boolean> };
      try {
        body = await req.json();
      } catch {
        return json({ error: "document invalide" }, 400);
      }
      const sections = { ...DEFAULT_SECTIONS };
      if (body.sections && typeof body.sections === "object") {
        for (const k of Object.keys(DEFAULT_SECTIONS)) {
          if (typeof body.sections[k] === "boolean") sections[k] = body.sections[k];
        }
      } else {
        Object.assign(sections, access.sections);
      }
      const next: Access = {
        open: typeof body.open === "boolean" ? body.open : access.open,
        sections,
        updated: Date.now(),
      };
      await blobs.setJSON("access", next);
      return json({ ok: true, open: next.open, sections: next.sections, updated: next.updated, asOrganiser: true, content: filterContent(next, true) });
    }
    return json({ error: "méthode non supportée" }, 405);
  }

  if (path.startsWith("/api/public/doc/") || path.includes("/api/public/doc/")) {
    if (method !== "GET") return json({ error: "méthode non supportée" }, 405);
    const docId = decodeURIComponent((context.params?.doc as string) || path.split("/api/public/doc/")[1] || "").replace(/\/+$/, "");
    const access = await readAccess();
    const meta = publicPayload().classements.find((c) => c.id === docId);
    const section = meta?.section;
    if (!canReadPublic(req, access, section)) {
      return json({ open: access.open, maintenance: !access.open, error: "indisponible" }, 403);
    }
    const file = DOC_FILES[docId];
    if (!file) return json({ error: "introuvable" }, 404);
    const fp = findDocFile(file);
    if (!fp) return json({ error: "introuvable" }, 404);
    const buf = readFileSync(fp);
    return new Response(buf, {
      status: 200,
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `inline; filename="${file}"`,
        "cache-control": "no-store",
      },
    });
  }

  const id = (context.params?.id as string | undefined) || "";

  if (method === "POST" && !id) {
    if (!authorised(req)) return json({ ok: false, error: "code invalide" }, 401);
    return json({ ok: true });
  }

  if (method === "GET" && !id) {
    const access = await readAccess();
    if (!canReadPublic(req, access, "live")) {
      return json({ open: access.open, maintenance: !access.open, hidden: access.open ? "live" : undefined, tournaments: [] }, 403);
    }
    const tournaments = (await readIndex()).sort((a, b) => (b.updated || 0) - (a.updated || 0));
    return json({ tournaments, open: access.open });
  }

  if (method === "GET" && id) {
    const access = await readAccess();
    if (!canReadPublic(req, access, "live")) {
      return json({ open: access.open, maintenance: !access.open, hidden: access.open ? "live" : undefined, error: "indisponible" }, 403);
    }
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
  path: ["/api/live", "/api/live/:id", "/api/public", "/api/public/doc/:doc"],
  method: ["GET", "PUT", "POST", "DELETE"],
};
