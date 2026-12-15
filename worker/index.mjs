import { handleStore } from "../server/store.mjs";

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (pathname === "/api/store" || pathname === "/api/store/") {
      return handleStore(request, env);
    }

    if (pathname.startsWith("/api/")) {
      return Response.json(
        { error: "API endpoint not found" },
        {
          status: 404,
          headers: { "Cache-Control": "no-store" },
        },
      );
    }

    return env.ASSETS.fetch(request);
  },
};
