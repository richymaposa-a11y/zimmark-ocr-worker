export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return new Response(JSON.stringify({ error: "Use POST" }), {
        status: 405,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    try {
      const { imageBase64, mimeType = "image/jpeg" } = await request.json();
      if (!imageBase64) {
        return new Response(JSON.stringify({ error: "Missing imageBase64" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      const cleanBase64 = imageBase64.includes(",")
        ? imageBase64.split(",")[1]
        : imageBase64;

      const geminiUrl =
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

      const geminiRes = await fetch(geminiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": env.GEMINI_API_KEY
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: "Extract only the student names from this school register image. Return strictly a JSON array of strings, e.g. [\"Tinashe Moyo\", \"Rudo Ncube\"]. Do not include marks, numbers, or extra text."
                },
                {
                  inlineData: {
                    mimeType,
                    data: cleanBase64
                  }
                }
              ]
            }
          ],
          generationConfig: {
            responseMimeType: "application/json"
          }
        })
      });

      const geminiData = await geminiRes.json();
      if (!geminiRes.ok) {
        return new Response(
          JSON.stringify({ error: "Gemini API error", details: geminiData }),
          {
            status: geminiRes.status,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          }
        );
      }

      const rawText =
        geminiData?.candidates?.[0]?.content?.parts?.[0]?.text || "[]";
      let names = [];
      try {
        const parsed = JSON.parse(rawText);
        names = Array.isArray(parsed)
          ? parsed.map((n) => String(n).trim()).filter(Boolean)
          : [];
      } catch {
        names = rawText
          .split("\n")
          .map((line) => line.replace(/^[-*\d.)\s"]+|[",\]]+$/g, "").trim())
          .filter(Boolean);
      }

      return new Response(JSON.stringify({ names }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    } catch (err) {
      return new Response(
        JSON.stringify({ error: "Worker failed", message: err.message }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        }
      );
    }
  }
};
