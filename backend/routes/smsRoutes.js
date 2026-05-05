import express from "express";
import multer from "multer";
import { sendBulkSms, getSmsResults, acknowledgeSms, getSmsById, saveEditedTemplate, getStandardTemplates, bulkResendFailed } from "../controllers/smsController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";

const router = express.Router();
const upload = multer({ dest: "uploads/" });

router.post("/send-bulk-sms", upload.single("file"), sendBulkSms);
router.post("/resend-failed", bulkResendFailed);
router.post("/templates/save-edited", saveEditedTemplate);
router.get("/results", authMiddleware, getSmsResults);
router.get("/templates", getStandardTemplates);
router.put("/ack/:smsId", acknowledgeSms);
router.get("/record/:smsId", getSmsById);
console.log("SMS ROUTES LOADED");
export default router;
