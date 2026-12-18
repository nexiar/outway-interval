import { afterEach, describe, expect, it, vi } from "vitest";

describe("schedules API client", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("fetches schedules from /api/v1 in live mode and encodes schedule IDs", async () => {
    vi.stubEnv("VITE_STATIC_API", "false");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [{ id: "interval1" }],
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: "a/b" }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const { fetchSchedules, fetchSchedule } = await import("./schedules");

    const list = await fetchSchedules();
    expect(list).toEqual([{ id: "interval1" }]);
    expect(fetchMock).toHaveBeenNthCalledWith(1, "/api/v1/schedules");

    const detail = await fetchSchedule("a/b");
    expect(detail).toEqual({ id: "a/b" });
    expect(fetchMock).toHaveBeenNthCalledWith(2, "/api/v1/schedules/a%2Fb");
  });

  it("fetches schedules from static-api JSON files when VITE_STATIC_API is true", async () => {
    vi.stubEnv("VITE_STATIC_API", "true");
    vi.stubEnv("BASE_URL", "/outway-interval/");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [{ id: "interval1" }],
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: "interval1" }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const { fetchSchedules, fetchSchedule } = await import("./schedules");

    await fetchSchedules();
    expect(fetchMock).toHaveBeenNthCalledWith(1, "/outway-interval/static-api/schedules.json");

    await fetchSchedule("interval1");
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/outway-interval/static-api/schedules/interval1.json",
    );
  });

  it("throws descriptive errors on non-OK HTTP responses", async () => {
    vi.stubEnv("VITE_STATIC_API", "false");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({ ok: false, status: 404 });
    vi.stubGlobal("fetch", fetchMock);

    const { fetchSchedules, fetchSchedule } = await import("./schedules");

    await expect(fetchSchedules()).rejects.toThrow("Failed to load workouts (503)");
    await expect(fetchSchedule("missing")).rejects.toThrow(
      "Failed to load workout 'missing' (404)",
    );
  });
});
