import { processOffRampSettlement } from "../services/offramp/processOffRampSettlement.service.js";

export async function processOffRampSettlementController(req, res) {
  const { quoteId } = req.params;

  if (typeof quoteId !== "string" || !/^\d+$/.test(quoteId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid quote ID",
    });
  }

  const result = await processOffRampSettlement(req.auth.userId, quoteId);

  return res.status(200).json({
    success: true,
    message: "Off-Ramp settlement processed successfully",
    data: result,
  });
}
