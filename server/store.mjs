import { createClient } from "@supabase/supabase-js";

export async function handleStore(req, env) {
  const reply = (data, status = 200) =>
    Response.json(data, {
      status,
      headers: { "Cache-Control": "no-store" },
    });

  if (req.method !== "POST") return reply({ error: "POST required" }, 405);

  const supabaseUrl = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
  if (!supabaseUrl || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return reply({ error: "Checkout is not configured" }, 503);
  }

  const db = createClient(supabaseUrl, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  let proof;
  try {
    const body = await req.text();
    if (body.length > 2100000) return reply({ error: "File too large" }, 413);

    const parsed = JSON.parse(body);
    const action = parsed?.action;
    const p =
      parsed?.p && typeof parsed.p === "object" && !Array.isArray(parsed.p)
        ? parsed.p
        : {};

    if (action === "contact") {
      const name = String(p.name || "").trim();
      const email = String(p.email || "").trim();
      const message = String(p.message || "").trim();

      if (
        !name ||
        name.length > 100 ||
        !message ||
        message.length > 3000 ||
        email.length > 254 ||
        !/^\\S+@\\S+\\.\\S+$/.test(email)
      ) {
        return reply({ error: "Check your contact details" }, 400);
      }

      const { error } = await db
        .from("contact_messages")
        .insert({ name, email, message });

      return error
        ? reply({ error: "Message unavailable" }, 503)
        : reply({ ok: true });
    }

    if (action === "subscribe") {
      const email = String(p.email || "").trim().toLowerCase();
      if (!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(email) || email.length > 254) {
        throw Error("Invalid email");
      }

      const { error } = await db
        .from("newsletter_subscribers")
        .upsert({ email }, { onConflict: "email", ignoreDuplicates: true });

      if (error) throw Error("Subscription unavailable");
      return reply({ ok: true });
    }

    if (action === "track") {
      const { data, error } = await db
        .from("orders")
        .select("id,status,total,shipment")
        .eq("id", p.id)
        .eq("token", p.token)
        .maybeSingle();

      if (error || !data) return reply({ error: "Order not found" }, 404);
      return reply(data);
    }

    if (!["quote", "checkout"].includes(action)) {
      return reply({ error: "Unknown action" }, 400);
    }

    delete p.proof;

    if (action === "checkout" && p.file) {
      const binary = atob(p.file);
      if (binary.length > 1500000) {
        throw Error("Use a PNG or JPEG proof under 1.5 MB");
      }

      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      const jpg =
        bytes.length >= 3 &&
        bytes[0] === 255 &&
        bytes[1] === 216 &&
        bytes[2] === 255;
      const png =
        bytes.length >= 8 &&
        bytes[0] === 137 &&
        bytes[1] === 80 &&
        bytes[2] === 78 &&
        bytes[3] === 71 &&
        bytes[4] === 13 &&
        bytes[5] === 10 &&
        bytes[6] === 26 &&
        bytes[7] === 10;

      if ((!jpg && !png) || p.method === "cod") {
        throw Error("Use a PNG or JPEG proof under 1.5 MB");
      }

      const contentType = jpg ? "image/jpeg" : "image/png";
      proof = crypto.randomUUID() + (jpg ? ".jpg" : ".png");

      const { error } = await db.storage
        .from("payment-proofs")
        .upload(proof, new Blob([bytes], { type: contentType }), {
          contentType,
        });

      if (error) throw Error("Upload failed");
      p.proof = proof;
    }

    delete p.file;

    const { data, error } = await db.rpc("checkout", {
      p,
      commit_order: action === "checkout",
    });

    if (error) {
      if (proof) {
        await db.storage.from("payment-proofs").remove([proof]);
      }

      const message = String(error.message || "");
      return reply(
        {
          error:
            message.includes("strict") || error.code === "P0002"
              ? "Select a shipping zone"
              : error.code === "P0001"
                ? message
                : "Check your order details",
        },
        400,
      );
    }

    if (proof) {
      const saved = await db
        .from("payments")
        .select("proof")
        .eq("order_id", data.id)
        .single();

      if (!saved.error && saved.data.proof !== proof) {
        await db.storage.from("payment-proofs").remove([proof]);
      }
    }

    return reply(data);
  } catch (error) {
    return reply(
      {
        error:
          error instanceof SyntaxError
            ? "Invalid request"
            : error instanceof Error
              ? error.message
              : "Request failed",
      },
      400,
    );
  }
}
