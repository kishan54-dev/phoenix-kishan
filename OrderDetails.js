// ================================================
// PHOENIX STORE - ORDER DETAILS
// ALU AUTOMATIC TOP-UP INTEGRATION
// ================================================

import { createClient } from
"https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";


// ================================================
// SUPABASE CONNECTION
// ================================================

const supabase = createClient(
    "https://tvhgxlqqeklrdlgbkosa.supabase.co",
    "sb_publishable_Ep28HPF1SXIXQXBF2i__eg_h_jmjw4I",
    {
        auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true
        }
    }
);



// ================================================
// HTML ELEMENTS
// ================================================

const walletBalanceElement =
    document.getElementById("walletBalance");

const walletBalanceCardElement =
    document.getElementById("walletBalanceCard");

const productImage =
    document.getElementById("productImage");

const productName =
    document.getElementById("productName");

const productPrice =
    document.getElementById("productPrice");

const minusBtn =
    document.getElementById("minusBtn");

const plusBtn =
    document.getElementById("plusBtn");

const quantityText =
    document.getElementById("quantity");

const totalPriceElement =
    document.getElementById("totalPrice");

const submitBtn =
    document.getElementById("submitBtn");

const uidInput =
    document.getElementById("uid");

const msg =
    document.getElementById("msg");


// ================================================
// MESSAGE HELPER
// ================================================

function showMessage(message, color = "red") {

    if (!msg) return;

    msg.style.color = color;
    msg.textContent = message;

}


// ================================================
// MAINTENANCE CHECK
// ================================================

const {
    data: { session }
} = await supabase.auth.getSession();

let isAdmin = false;


if (session) {

    const { data: admin } = await supabase
        .from("admin_users")
        .select("id")
        .eq("id", session.user.id)
        .maybeSingle();

    if (admin) {
        isAdmin = true;
    }

}


// ================================================
// MAINTENANCE REDIRECT
// ================================================

const { data: settings } = await supabase
    .from("settings")
    .select("maintenance")
    .eq("id", 1)
    .single();


if (
    settings?.maintenance === true &&
    !isAdmin
) {

    window.location.replace("maintenance.html");

    throw new Error("Maintenance mode active");

}


// ================================================
// LOGIN CHECK
// ================================================

if (!session) {

    window.location.href = "login.html";

    throw new Error("User not authenticated");

}


// ================================================
// LOAD USER PROFILE
// ================================================

const { data: profile, error: profileError } =
    await supabase
        .from("profiles")
        .select("wallet_balance")
        .eq("id", session.user.id)
        .single();


if (profileError || !profile) {

    showMessage("Unable to load wallet balance.");

    throw new Error("Profile loading failed");

}


let walletBalance =
    Number(profile.wallet_balance || 0);


// ================================================
// DISPLAY WALLET
// ================================================

function updateWalletDisplay() {

    const formattedBalance =
        "Rs. " + walletBalance.toFixed(2);

    if (walletBalanceElement) {
        walletBalanceElement.textContent =
            formattedBalance;
    }

    if (walletBalanceCardElement) {
        walletBalanceCardElement.textContent =
            formattedBalance;
    }

}

updateWalletDisplay();


// ================================================
// LOAD SELECTED PRODUCT
// ================================================

let product;

try {

    product = JSON.parse(
        localStorage.getItem("selectedProduct")
    );

} catch (error) {

    product = null;

}


if (
    !product ||
    !Number.isInteger(Number(product.id)) ||
    !Number.isFinite(Number(product.price)) ||
    Number(product.price) <= 0
) {

    window.location.href = "topup.html";

    throw new Error("Invalid selected product");

}


// ================================================
// PRODUCT DETAILS
// ================================================

if (productImage) {

    productImage.src = product.image || "";

    productImage.alt = product.title || "Product";

}

if (productName) {

    productName.textContent =
        product.title || "Product";

}

if (productPrice) {

    productPrice.textContent =
        "Rs. " + Number(product.price).toFixed(2);

}


// ================================================
// QUANTITY SYSTEM
// ================================================

let quantity = 1;

const productUnitPrice =
    Number(product.price);


function updateTotal() {

    if (quantityText) {

        quantityText.textContent = quantity;

    }

    if (totalPriceElement) {

        totalPriceElement.textContent =
            "Rs. " +
            (productUnitPrice * quantity).toFixed(2);

    }

}


updateTotal();


// ================================================
// PLUS BUTTON
// ================================================

plusBtn?.addEventListener("click", () => {

    if (quantity < 5) {

        quantity++;

        updateTotal();

    }

});


// ================================================
// MINUS BUTTON
// ================================================

minusBtn?.addEventListener("click", () => {

    if (quantity > 1) {

        quantity--;

        updateTotal();

    }

});


// ================================================
// ORDER SUBMISSION
// ================================================

let orderProcessing = false;


submitBtn?.addEventListener("click", async () => {


    // ============================================
    // PREVENT DUPLICATE SUBMISSION
    // ============================================

    if (orderProcessing) {
        return;
    }


    // ============================================
    // GET UID
    // ============================================

    const uid = uidInput?.value.trim() || "";


    if (!uid) {

        showMessage(
            "⚠ Please enter your Game UID",
            "red"
        );

        uidInput?.focus();

        return;

    }


    // ============================================
    // VALIDATE QUANTITY
    // ============================================

    if (
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 5
    ) {

        showMessage(
            "Invalid quantity.",
            "red"
        );

        return;

    }


    // ============================================
    // CHECK PRODUCT PRICE
    // ============================================

    const expectedTotal =
        productUnitPrice * quantity;


    if (
        !Number.isFinite(expectedTotal) ||
        expectedTotal <= 0
    ) {

        showMessage(
            "Invalid product price.",
            "red"
        );

        return;

    }


    // ============================================
    // GET CURRENT SESSION
    // ============================================

    const {
        data: { session: currentSession },
        error: sessionError
    } = await supabase.auth.getSession();


    if (sessionError || !currentSession) {

        showMessage(
            "Your session expired. Please login again.",
            "red"
        );

        setTimeout(() => {
            window.location.href = "login.html";
        }, 1200);

        return;

    }


    // ============================================
    // START ORDER
    // ============================================

    orderProcessing = true;

    submitBtn.disabled = true;

    submitBtn.textContent = "Processing...";

    showMessage(
        "⏳ Processing your order...",
        "limegreen"
    );


    try {


        // ========================================
        // ALU ORDER BACKEND REQUEST
        // ========================================

        const response = await fetch(
            "/.netlify/functions/alu-order",
            {

                method: "POST",

                headers: {

                    "Content-Type": "application/json",

                    "Authorization":
                        `Bearer ${currentSession.access_token}`

                },

                body: JSON.stringify({

                    product_id: Number(product.id),

                    uid: uid,

                    quantity: quantity

                })

            }
        );


        // ========================================
        // READ RESPONSE
        // ========================================

        let result;

        try {

            result = await response.json();

        } catch {

            throw new Error(
                "Invalid server response."
            );

        }


        // ========================================
        // HANDLE SERVER ERROR
        // ========================================

        if (!response.ok || !result.success) {

            throw new Error(
                result.message ||
                "Order processing failed."
            );

        }


        // ========================================
        // ORDER ACCEPTED
        // ========================================

        showMessage(
            "✅ Order submitted successfully!",
            "limegreen"
        );


        // ========================================
        // UPDATE WALLET DISPLAY
        // ========================================

        if (
            result.new_balance !== undefined &&
            result.new_balance !== null
        ) {

            walletBalance =
                Number(result.new_balance);

            updateWalletDisplay();

        } else {

            const { data: updatedProfile } =
                await supabase
                    .from("profiles")
                    .select("wallet_balance")
                    .eq("id", currentSession.user.id)
                    .single();

            if (updatedProfile) {

                walletBalance =
                    Number(updatedProfile.wallet_balance || 0);

                updateWalletDisplay();

            }

        }


        // ========================================
        // DISCORD NOTIFICATION
        // ========================================

        try {

            await fetch(
                "/.netlify/functions/discord-pending",
                {

                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({

                        productName: product.title,

                        uid: uid,

                        quantity: quantity,

                        totalPrice:
                            Number(result.total_price || expectedTotal),

                        orderNumber:
                            result.order_number || null

                    })

                }
            );

        } catch (discordError) {

            console.error(
                "Discord notification failed:",
                discordError
            );

        }


        // ========================================
        // REDIRECT TO HISTORY
        // ========================================

        setTimeout(() => {

            window.location.href = "history.html";

        }, 1200);


    } catch (error) {


        console.error(
            "Phoenix Order Error:",
            error
        );


        showMessage(
            "❌ " + (
                error.message ||
                "Order failed. Please try again."
            ),
            "red"
        );


        // ========================================
        // ENABLE BUTTON AGAIN
        // ========================================

        orderProcessing = false;

        submitBtn.disabled = false;

        submitBtn.textContent = "Place Order";


    }

});


// ================================================
// PHOENIX STORE ORDER DETAILS READY
// ================================================

console.log(
    "Phoenix Store OrderDetails initialized successfully."
);