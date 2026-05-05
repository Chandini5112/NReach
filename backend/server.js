import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import { connectDB } from "./config/db.js";
import smsRoutes from "./routes/smsRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import studentRoutes from "./routes/studentRoutes.js";
import { errorHandler } from "./middleware/errorMiddleware.js";
import { checkTwilioAccountStatus } from "./config/twillio.js";
import { seedUsers } from "./controllers/authController.js";
import fetch from "node-fetch"


dotenv.config();
await connectDB();
checkTwilioAccountStatus();


const app = express();
app.use(cors());
app.use(express.json());

app.use("/api", authRoutes);
app.use("/api/sms", smsRoutes);
app.use("/api/student", studentRoutes);
app.use(errorHandler);

app.get("/tts-proxy", async (req, res) => {
    const { text, lang } = req.query;
    if (!text || !lang) return res.status(400).send("Missing params");

    const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${lang}&q=${encodeURIComponent(text)}`;

    try {
        const response = await fetch(url, {
            headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36",
                "Referer": "https://translate.google.com/",
            },
        });

        if (!response.ok) {
            console.error("Google TTS failed:", response.status);
            return res.status(502).send("TTS fetch failed");
        }

        res.set({
            "Content-Type": "audio/mpeg",
            "Cache-Control": "no-cache",
        });

        response.body.pipe(res);

    } catch (err) {
        console.error("TTS proxy error:", err);
        res.status(500).send("Proxy error");
    }
});
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));