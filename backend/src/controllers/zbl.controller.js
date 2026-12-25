import {verifyAccount} from "../services/zbl/account.service.js";
import{ verifyTx } from "../services/zbl/tx.service.js";

export async function verifyCustomerAccount(req, res) {
    try{

        const accountNumber = req.params.accountNumber;

        // Validate account number //
        if (
            typeof accountNumber !== "string" ||
            !/^\d{10}$/.test(accountNumber)
        ) {
            return res.status(400).json({
                status: "error",
                message: "Valid 10-digit account number is required"
            });
        }

        const account = await verifyAccount(accountNumber);

        if(!account){
            return res.status(404).json({
                status: "error",
                message: "account not found"
            });
        }

        return res.status(200).json({
            status: "success",
            account
        });

    }catch (error) {
    if (error.code === "ZBL_HTTP_ERROR") {
        if (error.status === 404) {
            return res.status(404).json({
                status: "error",
                message: "Bank account not found"
            });
        }

        if (error.status === 401 || error.status === 403) {
            console.error("ZBL internal authentication failed:", error.message);

            return res.status(502).json({
                status: "error",
                message: "Bank service authentication error"
            });
        }

        console.error("ZBL HTTP error:", {
            status: error.status,
            message: error.message
        });

        return res.status(502).json({
            status: "error",
            message: "Bank service returned an error"
        });
    }

    if (error.code === "ZBL_TIMEOUT_ERROR") {
        console.error("ZBL request timed out:", error.message);

        return res.status(504).json({
            status: "error",
            message: "Bank service timed out"
        });
    }

    if (error.code === "ZBL_NETWORK_ERROR") {
        console.error("ZBL network error:", error.message);

        return res.status(503).json({
            status: "error",
            message: "Bank service is currently unavailable"
        });
    }

    console.error("Account verification error:", error);

    return res.status(500).json({
        status: "error",
        message: "Internal server error"
    });
}
}

export async function verifyTxn(req, res) {
    try{
        const reference  = req.params.reference;

        // Validate reference  //
        if (
            typeof reference !== "string" ||
            reference.trim().length === 0 ||
            reference.length > 100
        ) {
            return res.status(400).json({
                status: "error",
                message: "Valid transaction reference is required"
            });
        }

        const tx = await verifyTx(reference);

        return res.status(200).json({
            status: "success",
            tx
        });


    }catch (error) {
    if (error.code === "ZBL_HTTP_ERROR") {
        if (error.status === 404) {
            return res.status(404).json({
                status: "error",
                message: "Tx not found"
            });
        }

        if (error.status === 401 || error.status === 403) {
            console.error("ZBL internal authentication failed:", error.message);

            return res.status(502).json({
                status: "error",
                message: "Bank service authentication error"
            });
        }

        console.error("ZBL HTTP error:", {
            status: error.status,
            message: error.message
        });

        return res.status(502).json({
            status: "error",
            message: "Bank service returned an error"
        });
    }

    if (error.code === "ZBL_TIMEOUT_ERROR") {
        console.error("ZBL request timed out:", error.message);

        return res.status(504).json({
            status: "error",
            message: "Bank service timed out"
        });
    }

    if (error.code === "ZBL_NETWORK_ERROR") {
        console.error("ZBL network error:", error.message);

        return res.status(503).json({
            status: "error",
            message: "Bank service is currently unavailable"
        });
    }

    console.error("Tx verification error:", error);

    return res.status(500).json({
        status: "error",
        message: "Internal server error"
    });
}
}