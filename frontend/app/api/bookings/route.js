async function forward(request) {
  const privateHost = process.env.BOOKING_API_PRIVATE_HOST;
  const apiUrl = privateHost ? `http://${privateHost}` : (process.env.API_URL || "http://127.0.0.1:8000");
  const base = apiUrl.replace(/\/+$/, "");
  const search = new URL(request.url).search;
  const options = {
    method: request.method,
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  };

  if (request.method === "POST") {
    options.headers = { "Content-Type": "application/json" };
    options.body = await request.text();
  }

  try {
    const response = await fetch(`${base}/bookings${search}`, options);
    return new Response(response.body, {
      status: response.status,
      headers: {
        "Content-Type": response.headers.get("Content-Type") || "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return Response.json({ detail: "Booking API unavailable." }, { status: 502 });
  }
}

export { forward as GET, forward as POST };
