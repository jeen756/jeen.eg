import { useState, useEffect } from "react";
import { defaults } from "../store";
import { platforms, profileUrl } from "../social";
import { client, rows } from "./data";
import { PageTitle } from "./ui";

export default function Website({ refresh }) {
  const [data, set] = useState<any>({}),
    [msg, m] = useState(""),
    [mobile, size] = useState(false);
  useEffect(() => {
    rows("website_settings")
      .then((r) =>
        set({
          ...defaults,
          ...r.find((x) => x.id === "published")?.data,
          ...r.find((x) => x.id === "draft")?.data,
        }),
      )
      .catch((e) => m(e.message));
  }, []);
  async function save(id) {
    const invalid = platforms.find(
      (p) => data[p.key]?.trim() && !profileUrl(p, data[p.key]),
    );
    if (invalid) {
      m("Check the " + invalid.name + " link");
      return;
    }
    const r = await client.from("website_settings").upsert({ id, data });
    m(r.error?.message || "Saved " + id);
    if (!r.error) refresh();
  }
  return (
    <>
      <PageTitle title="Website" />
      <section className="panel website-form">
        <fieldset>
          <legend>Social media</legend>
          <div className="formGrid">
            {platforms.map((p) => (
              <label key={p.key}>
                {p.name}
                <input
                  value={data[p.key] || ""}
                  placeholder={
                    p.key === "whatsapp"
                      ? "WhatsApp link or phone number"
                      : "https://" + p.host + "/…"
                  }
                  onChange={(e) => set({ ...data, [p.key]: e.target.value })}
                />
              </label>
            ))}
          </div>
        </fieldset>
        <div className="formGrid">
          {"brand story shipping_policy return_policy contact headline hero_description button destination hero mobile_hero hero_video logo primary background font announcement contact_email instapay vodafone free_shipping"
            .split(" ")
            .map((k) => (
              <label key={k}>
                {k.replaceAll("_", " ")}
                <input
                  value={data[k] || ""}
                  onChange={(e) => set({ ...data, [k]: e.target.value })}
                />
              </label>
            ))}
          {["cod", "maintenance", "rtl"].map((k) => (
            <label key={k}>
              {k}
              <input
                type="checkbox"
                checked={!!data[k]}
                onChange={(e) => set({ ...data, [k]: e.target.checked })}
              />
            </label>
          ))}
        </div>
        <label>
          Upload campaign image
          <input
            type="file"
            accept="image/png,image/webp,image/jpeg"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const name = crypto.randomUUID();
              const r = await client.storage
                .from("hero-media")
                .upload(name, file);
              if (r.error) m(r.error.message);
              else
                set({
                  ...data,
                  hero: client.storage.from("hero-media").getPublicUrl(name)
                    .data.publicUrl,
                });
            }}
          />
        </label>
        <button onClick={() => size(!mobile)}>
          Preview {mobile ? "desktop" : "mobile"}
        </button>
        <div
          className="preview"
          style={{ maxWidth: mobile ? 360 : 850, background: data.background }}
        >
          <img alt="" src={(mobile && data.mobile_hero) || data.hero} />
          <strong>{data.headline}</strong>
          <span>{data.button}</span>
        </div>
        <div className="controls">
          <button onClick={() => save("draft")}>Save draft</button>
          <button className="primary" onClick={() => save("published")}>
            Publish
          </button>
        </div>
        <p role="status">{msg}</p>
      </section>
    </>
  );
}
