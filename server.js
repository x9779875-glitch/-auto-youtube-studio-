const express = require('express');
const multer = require('multer');
const { GoogleGenAI } = require('@google/genai');

const app = express();
const upload = multer({ storage: multer.memoryStorage() });

// ==========================================
// ใส่รหัส API Key ของคุณที่นี่
// ==========================================
const GEMINI_API_KEY =AIzaSyDzoSqoLLZnzMf9KWI8IxhPyVPswdgibXw
const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

// กำหนด Schema สำหรับผลลัพธ์ที่ต้องการ (Structured Output)
const patternSchema = {
    type: "OBJECT",
    properties: {
        pattern: {
            type: "STRING",
            enum: ["สลับ", "ตัด", "ไหล", "ยังไม่ชัดเจน"],
            description: "รูปแบบเค้าไพ่หลักที่ตรวจพบ"
        },
        confidence: {
            type: "NUMBER",
            description: "คะแนนความมั่นใจระหว่าง 0 ถึง 1"
        },
        reasoning: {
            type: "STRING",
            description: "คำอธิบายเหตุผลสั้นๆ ตามหลักการบาคาร่า"
        },
        signalAction: {
            type: "STRING",
            enum: ["WAIT", "BET_PLAYER", "BET_BANKER"],
            description: "คำแนะนำการเดิมพันเบื้องต้น"
        }
    },
    required: ["pattern", "confidence", "reasoning", "signalAction"]
};

app.post('/analyze-frame', upload.single('image'), async (req, res) => {
    try {
        if (!req.file) {
             return res.status(400).json({ error: "ไม่พบข้อมูลรูปภาพ" });
        }

        // 1. ส่งภาพและ Prompt ให้ Gemini วิเคราะห์
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: [
                {
                    inlineData: {
                        data: req.file.buffer.toString("base64"),
                        mimeType: "image/jpeg"
                    }
                },
                "วิเคราะห์ภาพหน้าจอนี้ และจำแนกรูปแบบเค้าไพ่บาคาร่า ประเมินความมั่นใจ และให้คำแนะนำเบื้องต้น"
            ],
            config: {
                responseMimeType: "application/json",
                responseSchema: patternSchema,
                temperature: 0.1, // เน้นความแม่นยำ ไม่แต่งเติม
            }
        });

        // แปลงผลลัพธ์เป็น Object
        const analysisResult = JSON.parse(response.text);

        // 2. กฎทางตรรกะ (Rules Engine) ตรวจสอบซ้ำ
        // ตัวอย่าง: ถ้า AI มั่นใจต่ำกว่า 0.7 ให้สั่ง WAIT เสมอ
        if (analysisResult.confidence < 0.7) {
            analysisResult.signalAction = "WAIT";
            analysisResult.reasoning += " | [System Rule] ความมั่นใจต่ำเกินไป ให้รอจังหวะใหม่";
        }

        // 3. ส่งผลลัพธ์กลับไปแสดงผลที่หน้าจอแอป
        res.json({
            status: "success",
            data: analysisResult
        });

    } catch (error) {
        console.error("Error analyzing frame:", error);
        res.status(500).json({ error: "เกิดข้อผิดพลาดในการประมวลผล", details: error.message });
    }
});

const PORT = 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
