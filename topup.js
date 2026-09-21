import { createClient } from
"https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";


// ===========================================
// SUPABASE
// ===========================================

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


// ===========================================
// GLOBAL VARIABLES
// ===========================================

let shellBalance = 0;

let resellerDiscount = 0;
let isReseller = false;

let resellerSystemEnabled = true;
let resellerPausedAt = null;
let wasReseller = false;


// ===========================================
// CHECK LOGIN
// ===========================================

const {
    data: { session }
} = await supabase.auth.getSession();


// ===========================================
// LOGIN REQUIRED
// ===========================================

if (!session) {

    window.location.replace("login.html");

    throw new Error("Login required");
}


// ===========================================
// WALLET BALANCE
// ===========================================

async function loadWalletBalance() {

    if (!session) {
        return;
    }

    try {

        const {
            data: profile,
            error
        } = await supabase
            .from("profiles")
            .select("wallet_balance")
            .eq("id", session.user.id)
            .single();


        if (error) {

            console.error(
                "Wallet Balance Error:",
                error
            );

            return;
        }


        const walletElement =
            document.getElementById(
                "walletBalance"
            );


        if (walletElement) {

            walletElement.textContent =
                "Rs. " +
                Number(
                    profile?.wallet_balance || 0
                ).toFixed(2);

        }

    } catch (error) {

        console.error(
            "Wallet Balance Request Error:",
            error
        );

    }

}


// ===========================================
// LOAD LIVE SHELL BALANCE
// ===========================================

async function loadShellBalance() {

    try {

        const response = await fetch(
            "/.netlify/functions/shell-order",
            {
                method: "POST",

                headers: {
                    "Content-Type":
                        "application/json"
                },

                body: JSON.stringify({
                    action: "balance"
                })
            }
        );


        const data =
            await response.json();


        if (
            !response.ok ||
            !data.success
        ) {

            console.error(
                "Shell API Balance Error:",
                data
            );

            shellBalance = 0;

            return;
        }


        shellBalance =
            Number(
                data.balance || 0
            );


        console.log(
            "🔥 Live Shell API Balance:",
            shellBalance
        );


    } catch (error) {

        console.error(
            "Shell Balance Request Error:",
            error
        );

        shellBalance = 0;

    }

}


// ===========================================
// GET PRODUCT AVAILABLE STOCK
// ===========================================

function getAvailableStock(
    shellCost
) {

    const cost =
        Number(shellCost || 0);


    if (cost <= 0) {
        return 0;
    }


    return Math.floor(
        shellBalance / cost
    );

}


// ===========================================
// UPDATE PRODUCT STOCK DISPLAY
// ===========================================

function updateProductStockDisplay() {

    document
        .querySelectorAll(".stock-status")
        .forEach(statusElement => {


            const shellCost =
                Number(
                    statusElement.dataset.shellCost || 0
                );


            const availableStock =
                getAvailableStock(
                    shellCost
                );


            statusElement.classList.remove(
                "in-stock",
                "out-of-stock"
            );


            if (availableStock > 0) {

                statusElement.classList.add(
                    "in-stock"
                );


                statusElement.innerHTML = `
                    <span class="stock-dot"></span>
                    ${availableStock} Available
                `;

            } else {

                statusElement.classList.add(
                    "out-of-stock"
                );


                statusElement.innerHTML = `
                    <span class="stock-dot"></span>
                    OUT OF STOCK
                `;

            }

        });

}


// ===========================================
// LIVE SHELL STOCK REFRESH
// ===========================================

setInterval(async () => {

    await loadShellBalance();

    updateProductStockDisplay();

}, 5000);


// ===========================================
// LOAD USER RESELLER DISCOUNT
// ===========================================

async function loadResellerDiscount() {

    if (!session) {
        return;
    }


    // =======================================
    // LOAD APPROVED RESELLER APPLICATION
    // =======================================

    const {
        data: application,
        error
    } = await supabase
        .from("reseller_applications")
        .select(`
            status,
            plan_id,
            expires_at,
            submitted_at,
            reseller_plans (
                discount_percentage
            )
        `)
        .eq(
            "user_id",
            session.user.id
        )
        .eq(
            "status",
            "approved"
        )
        .order(
            "submitted_at",
            {
                ascending: false
            }
        )
        .limit(1)
        .maybeSingle();


    // =======================================
    // APPLICATION ERROR
    // =======================================

    if (error) {

        console.error(
            "Reseller discount error:",
            error
        );


        resellerDiscount = 0;
        isReseller = false;
        wasReseller = false;

        return;

    }


    // =======================================
    // NO APPROVED RESELLER
    // =======================================

    if (
        !application ||
        !application.reseller_plans
    ) {

        resellerDiscount = 0;
        isReseller = false;
        wasReseller = false;


        console.log(
            "ℹ️ Normal user pricing"
        );


        return;

    }


    // =======================================
    // RESELLER FOUND
    // =======================================

    wasReseller = true;


    // =======================================
    // CHECK EXPIRY
    // =======================================

    if (
        !application.expires_at ||
        new Date(
            application.expires_at
        ) <= new Date()
    ) {

        resellerDiscount = 0;
        isReseller = false;


        console.log(
            "⚠️ Reseller membership expired"
        );


        return;

    }


    // =======================================
    // LOAD RESELLER SYSTEM STATUS
    // =======================================

    const {
        data: systemSettings,
        error: systemError
    } = await supabase
        .from("reseller_system_settings")
        .select(`
            enabled,
            paused_at
        `)
        .eq("id", 1)
        .maybeSingle();


    if (systemError) {

        console.error(
            "Reseller system status error:",
            systemError
        );


        resellerDiscount = 0;
        isReseller = false;
        resellerSystemEnabled = false;

        return;

    }


    // =======================================
    // SAVE SYSTEM STATUS
    // =======================================

    resellerSystemEnabled =
        systemSettings?.enabled === true;


    resellerPausedAt =
        systemSettings?.paused_at || null;


    // =======================================
    // RESELLER SYSTEM DISABLED
    // =======================================

    if (!resellerSystemEnabled) {

        resellerDiscount = 0;
        isReseller = false;


        console.log(
            "🔴 Reseller System Temporarily Disabled"
        );


        console.log(
            "⏱️ Disabled Since:",
            resellerPausedAt
        );


        return;

    }


    // =======================================
    // ACTIVE RESELLER
    // =======================================

    resellerDiscount =
        Number(
            application
                .reseller_plans
                .discount_percentage || 0
        );


    isReseller =
        resellerDiscount > 0;


    console.log(
        "✅ Active reseller:",
        resellerDiscount + "% discount"
    );

}


// ===========================================
// SHOW RESELLER SYSTEM WARNING
// ===========================================

function showResellerSystemWarning() {

    document
        .getElementById(
            "resellerSystemWarning"
        )
        ?.remove();


    if (resellerSystemEnabled) {
        return;
    }


    if (!wasReseller) {
        return;
    }


    const warning =
        document.createElement("div");


    warning.id =
        "resellerSystemWarning";


    warning.innerHTML = `

        <div class="reseller-system-warning">

            <div class="warning-icon">

                <i class="fa-solid fa-triangle-exclamation"></i>

            </div>


            <div class="warning-content">

                <strong>
                    Reseller Access Temporarily Disabled
                </strong>


                <p>
                    Your Phoenix Store reseller access has been
                    temporarily disabled by the administrator.
                    Your account is currently using normal user pricing.
                </p>


                ${
                    resellerPausedAt
                        ? `
                            <small>
                                Disabled since:
                                ${new Date(
                                    resellerPausedAt
                                ).toLocaleString()}
                            </small>
                        `
                        : ""
                }

            </div>

        </div>

    `;


    const container =
        document.getElementById(
            "productsContainer"
        );


    if (container) {

        container.parentNode.insertBefore(
            warning,
            container
        );

    }

}


// ===========================================
// CATEGORY ICONS
// ===========================================

const categoryIcons = {

    "Membership":
        "🔥",

    "Diamonds":
        "💎",

    "Level UP Pass":
        "🎮"

};


// ===========================================
// PRODUCT IMAGES
// ===========================================

const categoryImages = {

    "Membership": [

        "../image/M-0.jpg",
        "../image/M-1.jpg",
        "../image/M-2.jpg",
        "../image/M-3.jpg",
        "../image/M-4.jpg"

    ],

    "Diamonds": [

        "../image/D-2.jpg"

    ],

    "Level UP Pass": [

        "../image/L-3.jpg"

    ]

};


// ===========================================
// LOAD PRODUCTS
// ===========================================

async function loadProducts() {

    const container =
        document.getElementById(
            "productsContainer"
        );


    if (!container) {

        console.error(
            "productsContainer not found"
        );

        return;

    }


    container.innerHTML =
        "<p>Loading products...</p>";


    // =======================================
    // GET PRODUCTS
    // =======================================

    const {
        data: products,
        error
    } = await supabase
        .from("products")
        .select("*")
        .eq("active", true)
        .order(
            "id",
            {
                ascending: true
            }
        );


    if (error) {

        console.error(
            "Products Error:",
            error
        );


        container.innerHTML =
            "<p>Failed to load products ❌</p>";


        return;

    }


    // =======================================
    // GET LIVE SHELL BALANCE
    // =======================================

    await loadShellBalance();


    // =======================================
    // EMPTY PRODUCTS
    // =======================================

    if (
        !products ||
        products.length === 0
    ) {

        container.innerHTML =
            "<p>No products available.</p>";

        return;

    }


    container.innerHTML = "";


    // =======================================
    // GROUP PRODUCTS
    // =======================================

    const groups = {};


    products.forEach(product => {

        if (!groups[product.category]) {

            groups[product.category] = [];

        }


        groups[
            product.category
        ].push(product);

    });


    // =======================================
    // CREATE CATEGORY SECTIONS
    // =======================================

    Object.keys(groups).forEach(
        category => {


            // =================================
            // CATEGORY TITLE
            // =================================

            const heading =
                document.createElement("h3");


            heading.innerText =
                `${
                    categoryIcons[
                        category
                    ] || "📦"
                } ${category}`;


            container.appendChild(
                heading
            );


            // =================================
            // PRODUCT GRID
            // =================================

            const grid =
                document.createElement("div");


            grid.className =
                "product-grid";


            // =================================
            // PRODUCTS
            // =================================

            groups[category].forEach(
                (product, index) => {


                    const card =
                        document.createElement(
                            "div"
                        );


                    card.className =
                        "product-card";


                    // =========================
                    // PRODUCT IMAGE
                    // =========================

                    let image;


                    if (
                        category ===
                        "Membership"
                    ) {

                        image =
                            categoryImages[
                                category
                            ][index] ||
                            "../image/M-0.jpg";

                    } else {

                        image =
                            categoryImages[
                                category
                            ][0];

                    }


                    // =========================
                    // PRODUCT NAME
                    // =========================

                    let displayName =
                        product.product_name;


                    if (
                        category ===
                        "Membership"
                    ) {

                        displayName =
                            displayName.replace(
                                " Membership",
                                ""
                            );

                    }


                    if (
                        category ===
                        "Diamonds"
                    ) {

                        displayName =
                            displayName.replace(
                                " Diamonds",
                                " 💎"
                            );

                    }


                    if (
                        category ===
                        "Level UP Pass"
                    ) {

                        displayName =
                            displayName.replace(
                                " Level UP Pass",
                                " Level"
                            );

                    }


                    // =========================
                    // PRICE
                    // =========================

                    const normalPrice =
                        Number(
                            product.price || 0
                        );


                    let finalPrice =
                        normalPrice;


                    if (
                        isReseller &&
                        resellerDiscount > 0
                    ) {

                        finalPrice =
                            normalPrice -
                            (
                                normalPrice *
                                resellerDiscount /
                                100
                            );

                    }


                    // =========================
                    // SHELL COST
                    // =========================

                    const shellCost =
                        Number(
                            product.garena_shell_cost || 0
                        );


                    // =========================
                    // AVAILABLE STOCK
                    // =========================

                    const availableStock =
                        getAvailableStock(
                            shellCost
                        );


                    // =========================
                    // CARD HTML
                    // =========================

                    card.innerHTML = `

                        <div class="product-image-wrap">

                            <img
                                src="${image}"
                                alt="${displayName}"
                                draggable="false"
                            >

                        </div>


                        <h4>
                            ${displayName}
                        </h4>


                        <div
                            class="stock-status ${
                                availableStock > 0
                                    ? "in-stock"
                                    : "out-of-stock"
                            }"
                            data-shell-cost="${shellCost}"
                        >

                            <span class="stock-dot"></span>

                            ${
                                availableStock > 0
                                    ? `${availableStock} Available`
                                    : "OUT OF STOCK"
                            }

                        </div>


                        ${
                            isReseller
                                ? `
                                    <p class="reseller-price">
                                        Rs. ${finalPrice.toFixed(2)}/=
                                    </p>
                                `
                                : `
                                    <p>
                                        Rs. ${normalPrice.toFixed(2)}/=
                                    </p>
                                `
                        }

                    `;


                    // =================================
                    // LONG PRESS VARIABLES
                    // =================================

                    let pressTimer = null;

                    let longPressTriggered =
                        false;


                    // =================================
                    // OPEN PRODUCT
                    // =================================

                    const openProduct =
                        async () => {


                            // =========================
                            // REFRESH LIVE BALANCE
                            // =========================

                            await loadShellBalance();


                            updateProductStockDisplay();


                            // =========================
                            // LIVE STOCK CHECK
                            // =========================

                            const liveAvailableStock =
                                getAvailableStock(
                                    shellCost
                                );


                            if (
                                liveAvailableStock <= 0
                            ) {

                                showOutOfStockPopup();

                                return;

                            }


                            // =========================
                            // LEVEL UP WARNING
                            // =========================

                            if (
                                product.category ===
                                "Level UP Pass"
                            ) {

                                await showLevelUpWarning();

                            }


                            // =========================
                            // SELECTED PRODUCT
                            // =========================

                            const selectedProduct = {

                                id:
                                    product.id,

                                category:
                                    product.category,

                                title:
                                    product.product_name,

                                fullTitle:
                                    `${product.product_name} (${finalPrice.toFixed(2)}/=)`,

                                image:
                                    image,

                                price:
                                    Number(
                                        finalPrice.toFixed(2)
                                    ),

                                normal_price:
                                    normalPrice,

                                reseller_discount:
                                    resellerDiscount,

                                is_reseller:
                                    isReseller,

                                reward_points:
                                    Number(
                                        product.reward_points || 0
                                    ),


                                // =========================
                                // SHELL API MAPPING
                                // =========================

                                shell_game_id:
                                    product.shell_game_id || "",

                                shell_product_id:
                                    product.shell_product_id || "",

                                garena_shell_cost:
                                    Number(
                                        product.garena_shell_cost || 0
                                    )

                            };


                            // =========================
                            // SAVE PRODUCT
                            // =========================

                            localStorage.setItem(
                                "selectedProduct",
                                JSON.stringify(
                                    selectedProduct
                                )
                            );


                            // =========================
                            // GO TO ORDER DETAILS
                            // =========================

                            window.location.href =
                                "OrderDetails.html";

                        };


                    // =================================
                    // LONG PRESS START
                    // =================================

                    const startLongPress =
                        () => {

                            if (!isReseller) {
                                return;
                            }


                            longPressTriggered =
                                false;


                            pressTimer =
                                setTimeout(
                                    () => {

                                        longPressTriggered =
                                            true;


                                        showResellerPricePopup(
                                            product,
                                            normalPrice,
                                            finalPrice,
                                            resellerDiscount,
                                            openProduct
                                        );

                                    },
                                    2000
                                );

                        };


                    // =================================
                    // LONG PRESS CANCEL
                    // =================================

                    const cancelLongPress =
                        () => {

                            if (pressTimer) {

                                clearTimeout(
                                    pressTimer
                                );

                                pressTimer =
                                    null;

                            }

                        };


                    // =================================
                    // MOUSE EVENTS
                    // =================================

                    card.addEventListener(
                        "mousedown",
                        startLongPress
                    );


                    card.addEventListener(
                        "mouseup",
                        cancelLongPress
                    );


                    card.addEventListener(
                        "mouseleave",
                        cancelLongPress
                    );


                    // =================================
                    // TOUCH EVENTS
                    // =================================

                    card.addEventListener(
                        "touchstart",
                        startLongPress,
                        {
                            passive: true
                        }
                    );


                    card.addEventListener(
                        "touchend",
                        cancelLongPress
                    );


                    card.addEventListener(
                        "touchcancel",
                        cancelLongPress
                    );


                    // =================================
                    // BLOCK CONTEXT MENU
                    // =================================

                    card.addEventListener(
                        "contextmenu",
                        event => {

                            event.preventDefault();

                            return false;

                        }
                    );


                    // =================================
                    // BLOCK TEXT SELECTION
                    // =================================

                    card.addEventListener(
                        "selectstart",
                        event => {

                            event.preventDefault();

                        }
                    );


                    // =================================
                    // BLOCK IMAGE DRAG
                    // =================================

                    card.addEventListener(
                        "dragstart",
                        event => {

                            event.preventDefault();

                        }
                    );


                    // =================================
                    // NORMAL CLICK
                    // =================================

                    card.addEventListener(
                        "click",
                        () => {


                            if (
                                longPressTriggered
                            ) {

                                longPressTriggered =
                                    false;

                                return;

                            }


                            openProduct();

                        }
                    );


                    // =================================
                    // ADD CARD
                    // =================================

                    grid.appendChild(
                        card
                    );

                }
            );


            // =================================
            // ADD GRID
            // =================================

            container.appendChild(
                grid
            );

        }
    );

}


// ===========================================
// RESELLER PRICE POPUP
// ===========================================

function showResellerPricePopup(
    product,
    normalPrice,
    finalPrice,
    discount,
    continueCallback
) {

    document
        .getElementById(
            "resellerPricePopup"
        )
        ?.remove();


    const overlay =
        document.createElement("div");


    overlay.id =
        "resellerPricePopup";


    overlay.className =
        "reseller-price-overlay";


    overlay.innerHTML = `

        <div class="reseller-price-popup">


            <button
                type="button"
                class="reseller-popup-close"
                aria-label="Close"
            >

                <i class="fa-solid fa-xmark"></i>

            </button>


            <div class="reseller-popup-icon">

                <i class="fa-solid fa-crown"></i>

            </div>


            <div class="reseller-popup-badge">

                RESELLER BENEFIT

            </div>


            <h2>

                ${product.product_name}

            </h2>


            <p class="reseller-popup-subtitle">

                Your exclusive reseller pricing

            </p>


            <div class="reseller-price-details">


                <div class="reseller-price-row">

                    <span>
                        Normal Price
                    </span>

                    <strong class="normal-price-popup">

                        Rs. ${normalPrice.toFixed(2)}

                    </strong>

                </div>


                <div class="reseller-price-row reseller-final-row">

                    <span>
                        Reseller Price
                    </span>

                    <strong>

                        Rs. ${finalPrice.toFixed(2)}/=

                    </strong>

                </div>


            </div>


            <div class="reseller-discount-badge">

                <i class="fa-solid fa-tag"></i>

                ${discount}% Reseller Discount

            </div>


            <button
                type="button"
                class="reseller-popup-continue"
            >

                Continue

                <i class="fa-solid fa-arrow-right"></i>

            </button>


        </div>

    `;


    document.body.appendChild(
        overlay
    );


    // =======================================
    // SHOW ANIMATION
    // =======================================

    requestAnimationFrame(() => {

        overlay.classList.add(
            "show"
        );

    });


    // =======================================
    // CLOSE
    // =======================================

    const closePopup =
        () => {

            overlay.classList.remove(
                "show"
            );


            setTimeout(() => {

                overlay.remove();

            }, 250);

        };


    overlay
        .querySelector(
            ".reseller-popup-close"
        )
        ?.addEventListener(
            "click",
            closePopup
        );


    // =======================================
    // CONTINUE
    // =======================================

    overlay
        .querySelector(
            ".reseller-popup-continue"
        )
        ?.addEventListener(
            "click",
            () => {


                closePopup();


                if (continueCallback) {

                    setTimeout(
                        () => {

                            continueCallback();

                        },
                        260
                    );

                }

            }
        );


    // =======================================
    // CLICK OUTSIDE
    // =======================================

    overlay.addEventListener(
        "click",
        event => {

            if (
                event.target === overlay
            ) {

                closePopup();

            }

        }
    );

}


// ===========================================
// LEVEL UP PASS WARNING
// ===========================================

function showLevelUpWarning() {

    return new Promise(
        resolve => {


            const overlay =
                document.createElement(
                    "div"
                );


            overlay.className =
                "levelup-warning-overlay";


            overlay.innerHTML = `

                <div class="levelup-warning-popup">


                    <div class="levelup-warning-icon">

                        <i class="fa-solid fa-triangle-exclamation"></i>

                    </div>


                    <h2>

                        Important Notice

                    </h2>


                    <p class="levelup-warning-subtitle">

                        Please read before purchasing

                    </p>


                    <div class="levelup-warning-message">


                        <div class="warning-row">

                            <i class="fa-solid fa-user"></i>

                            <span>

                                One Account Can Buy

                                <strong>
                                    Level Up Pass
                                </strong>

                                Only One Time.

                            </span>

                        </div>


                        <div class="warning-row">

                            <i class="fa-solid fa-rotate-left"></i>

                            <span>

                                If You Buy Again,

                                <strong>
                                    Phoenix Store
                                </strong>

                                Will Not Take Any Action On Refund.

                            </span>

                        </div>


                        <div class="warning-row">

                            <i class="fa-solid fa-ban"></i>

                            <span>

                                All Purchases Are

                                <strong>
                                    One-way
                                </strong>

                                (No Refund).

                            </span>

                        </div>


                    </div>


                    <div class="levelup-warning-note">

                        <i class="fa-solid fa-circle-info"></i>

                        Please make sure you are purchasing
                        for the correct Free Fire account.

                    </div>


                    <button
                        type="button"
                        class="levelup-warning-ok"
                    >

                        I Understand & Continue

                        <i class="fa-solid fa-arrow-right"></i>

                    </button>


                </div>

            `;


            document.body.appendChild(
                overlay
            );


            requestAnimationFrame(() => {

                overlay.classList.add(
                    "show"
                );

            });


            // =================================
            // CLOSE
            // =================================

            const closePopup =
                () => {

                    overlay.classList.remove(
                        "show"
                    );


                    setTimeout(() => {

                        overlay.remove();

                        resolve(true);

                    }, 250);

                };


            overlay
                .querySelector(
                    ".levelup-warning-ok"
                )
                ?.addEventListener(
                    "click",
                    closePopup
                );

        }
    );

}


// ===========================================
// OUT OF STOCK POPUP
// ===========================================

function showOutOfStockPopup() {

    document
        .getElementById(
            "outOfStockPopup"
        )
        ?.remove();


    const overlay =
        document.createElement(
            "div"
        );


    overlay.id =
        "outOfStockPopup";


    overlay.className =
        "out-stock-overlay";


    overlay.innerHTML = `

        <div class="out-stock-popup">


            <button
                type="button"
                class="out-stock-close"
                aria-label="Close"
            >

                <i class="fa-solid fa-xmark"></i>

            </button>


            <div class="out-stock-logo">

                <span>🔥</span>

            </div>


            <div class="out-stock-brand">

                PHOENIX STORE

            </div>


            <div class="out-stock-icon">

                <i class="fa-solid fa-box-open"></i>

            </div>


            <h2>

                Out of Stock

            </h2>


            <p class="out-stock-message">

                This product is temporarily
                unavailable.

            </p>


            <p class="out-stock-submessage">

                We are currently restocking this
                product. Please wait patiently
                and check again later.

            </p>


            <div class="out-stock-contact">

                <i class="fa-solid fa-headset"></i>

                <div>

                    <span>
                        Need assistance?
                    </span>

                    <strong>
                        +94 75 537 7823
                    </strong>

                </div>

            </div>


            <button
                type="button"
                class="out-stock-ok"
            >

                <i class="fa-solid fa-check"></i>

                Got It

            </button>


        </div>

    `;


    document.body.appendChild(
        overlay
    );


    requestAnimationFrame(() => {

        overlay.classList.add(
            "show"
        );

    });


    // =======================================
    // CLOSE POPUP
    // =======================================

    const closePopup =
        () => {

            overlay.classList.remove(
                "show"
            );


            setTimeout(() => {

                overlay.remove();

            }, 250);

        };


    // =======================================
    // CLOSE BUTTON
    // =======================================

    overlay
        .querySelector(
            ".out-stock-close"
        )
        ?.addEventListener(
            "click",
            closePopup
        );


    // =======================================
    // OK BUTTON
    // =======================================

    overlay
        .querySelector(
            ".out-stock-ok"
        )
        ?.addEventListener(
            "click",
            closePopup
        );


    // =======================================
    // OUTSIDE CLICK
    // =======================================

    overlay.addEventListener(
        "click",
        event => {

            if (
                event.target === overlay
            ) {

                closePopup();

            }

        }
    );

}


// ===========================================
// START APPLICATION
// ===========================================

await loadWalletBalance();

await loadShellBalance();

await loadResellerDiscount();

showResellerSystemWarning();

await loadProducts();


// ===========================================
// FINAL STOCK SYNC
// ===========================================

updateProductStockDisplay();


// ===========================================
// DEBUG
// ===========================================

console.log(
    "🔥 Phoenix Store Topup Loaded"
);

console.log(
    "🔥 Current Shell Balance:",
    shellBalance
);

console.log(
    "👤 Reseller:",
    isReseller
);

console.log(
    "💰 Reseller Discount:",
    resellerDiscount + "%"
);