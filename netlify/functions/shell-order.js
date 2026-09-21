export default async (req) => {

  try {

    if (req.method !== "POST") {

      return new Response(
        JSON.stringify({
          success: false,
          error: "Method not allowed"
        }),
        {
          status: 405,
          headers: {
            "Content-Type": "application/json"
          }
        }
      );

    }

    const apiKey =
      process.env.SHELL_API_KEY;

    if (!apiKey) {

      return new Response(
        JSON.stringify({
          success: false,
          error: "SHELL_API_KEY is missing"
        }),
        {
          status: 500,
          headers: {
            "Content-Type": "application/json"
          }
        }
      );

    }

    const body = await req.json();

    const action =
      body?.action || "balance";


    /* =====================================================
       BALANCE
    ===================================================== */

    if (action === "balance") {

      const response = await fetch(
        "https://shelltopup.com/api/v1/balance",
        {
          method: "GET",
          headers: {
            "Authorization": `Bearer ${apiKey}`,
            "Accept": "application/json"
          }
        }
      );

      const data = await response.json();

      if (!response.ok) {

        return new Response(
          JSON.stringify({
            success: false,
            error: data
          }),
          {
            status: response.status,
            headers: {
              "Content-Type": "application/json"
            }
          }
        );

      }

      return new Response(
        JSON.stringify({
          success: true,
          balance: data.balance,
          currency: data.currency
        }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json"
          }
        }
      );

    }


    /* =====================================================
       ORDER
    ===================================================== */

    if (action === "order") {

      const gameId =
        body?.gameId;

      const productId =
        body?.productId;

      const playerId =
        body?.playerId;

      const region =
        body?.region;

      const quantity =
        Number(body?.quantity || 1);

      const clientKey =
        body?.clientKey;


      if (
        !gameId ||
        !productId ||
        !playerId ||
        !region
      ) {

        return new Response(
          JSON.stringify({
            success: false,
            error: "Missing required order fields"
          }),
          {
            status: 400,
            headers: {
              "Content-Type": "application/json"
            }
          }
        );

      }


      if (
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 5
      ) {

        return new Response(
          JSON.stringify({
            success: false,
            error: "Invalid quantity"
          }),
          {
            status: 400,
            headers: {
              "Content-Type": "application/json"
            }
          }
        );

      }


      const finalClientKey =
        clientKey ||
        crypto.randomUUID();


      const response = await fetch(
        "https://shelltopup.com/api/v1/order",
        {
          method: "POST",

          headers: {
            "Authorization": `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "Accept": "application/json"
          },

          body: JSON.stringify({

            gameId,
            productId,
            playerId,
            region,
            quantity,

            clientKey:
              finalClientKey

          })
        }
      );


      const rawText =
        await response.text();


      let data;

      try {

        data =
          JSON.parse(rawText);

      } catch {

        return new Response(
          JSON.stringify({
            success: false,
            error: "Shell API returned invalid JSON",
            status: response.status,
            response:
              rawText.substring(0, 2000)
          }),
          {
            status: 502,
            headers: {
              "Content-Type": "application/json"
            }
          }
        );

      }


      if (!response.ok) {

        console.error(
          "Shell Order API Error:",
          data
        );

        return new Response(
          JSON.stringify({
            success: false,
            error: data,
            status: response.status
          }),
          {
            status: response.status,
            headers: {
              "Content-Type": "application/json"
            }
          }
        );

      }


      return new Response(
        JSON.stringify({
          success: true,
          order: data.order,
          balance: data.balance
        }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json"
          }
        }
      );

    }


    /* =====================================================
       INVALID ACTION
    ===================================================== */

    return new Response(
      JSON.stringify({
        success: false,
        error: "Invalid action"
      }),
      {
        status: 400,
        headers: {
          "Content-Type": "application/json"
        }
      }
    );


  } catch (error) {

    console.error(
      "Shell Order Error:",
      error
    );

    return new Response(
      JSON.stringify({
        success: false,
        error: error.message
      }),
      {
        status: 500,
        headers: {
          "Content-Type": "application/json"
        }
      }
    );

  }

};