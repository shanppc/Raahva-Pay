export function receiveAlchemyWebhook(req, res, next) {
    try {
        const payload = JSON.parse(req.body.toString("utf8"));

        return res.status(200).json({
            status: "success",
            payload,
        });
    } catch (error) {
        return next(error);
    }
}